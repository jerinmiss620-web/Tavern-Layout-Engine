import { TtBatchService } from './batch-tt.js';

export function batchHost(host) {
    const kind = String(host?.kind || '');
    if (kind === 'st' || kind === 'tt') return kind;
    throw Error('无法确认当前 ST/TT 宿主，已停止选择批量读写接口。');
}

export async function createBatchClient(bridge, host, signal = null) {
    const kind = batchHost(host);
    if (typeof host?.fetch !== 'function') throw Error('Organizer 内容工具缺少受限宿主请求能力。');
    if (kind === 'tt') {
        const runtime = host.tt;
        if (!runtime || runtime.abiVersion !== 2 || !['desktop', 'mobile'].includes(runtime.hostKind) ||
            !runtime.store || typeof runtime.invoke?.safeInvoke !== 'function' || typeof host.fetchAsset !== 'function') {
            throw Error('TT ABI v2、宿主类型或扩展存储能力尚未验证；已停止直接写入。');
        }
        const env = {
            __TAURITAVERN__: {
                ready: runtime.ready,
                abiVersion: runtime.abiVersion,
                api: { extension: { store: runtime.store } },
                invoke: { safeInvoke: (...args) => runtime.invoke.safeInvoke(...args) },
            },
            __TAURITAVERN_HOST__: { kind: runtime.hostKind },
        };
        const service = new TtBatchService({
            context: () => bridge.context(),
            host: env,
            fetcher: (path, init = {}) => host.fetch(path, { ...init, signal }),
            assetFetcher: (path, init = {}) => host.fetchAsset(path, { ...init, signal }),
            withLock: runtime.withLock,
            signal,
        });
        await service.init();
        return service;
    }

    const request = async (name, body) => {
        const response = await host.fetch('/api/plugins/global-batch-replace/' + name, {
            method: 'POST',
            headers: bridge.context().getRequestHeaders(),
            body: JSON.stringify(body), signal,
        });
        if (response.status === 404) {
            throw Error('本地批量替换模块尚未加载。请安装 plugins/global-batch-replace，在 config.yaml 启用 enableServerPlugins 并重启 SillyTavern。');
        }
        return response;
    };
    return {
        host: 'st',
        async call(name, body = {}) {
            const response = await request(name, body), data = await response.json();
            if (!response.ok || data.error) throw Error(data.error || '请求失败（' + response.status + '）。');
            return data;
        },
        async download(id) {
            const response = await request('download', { id });
            if (!response.ok) throw Error('备份下载失败。');
            return response.blob();
        },
        async importBackup(blob) {
            if (blob.size > 256 * 1024 * 1024) throw Error('备份 ZIP 超过 256 MB。');
            const response = await host.fetch('/api/plugins/global-batch-replace/import', {
                method: 'POST',
                headers: { ...bridge.context().getRequestHeaders(), 'Content-Type': 'application/zip' },
                body: blob, signal,
            });
            if (response.status === 404) throw Error('请安装 TLE 配套服务端插件以支持 ZIP 导入。');
            const data = await response.json();
            if (!response.ok || data.error) throw Error(data.error || '备份导入失败。');
            return data;
        },
    };
}

import { validateRules, previewSegments } from './batch-engine.js';
import { createBatchClient } from './batch-runtime.js';
import { describeResource, resolveScope } from './catalog.js';

// Owns content operations only. The host supplies its one search input, list,
// resource-row factory, filters and resource-selection state.
export class OrganizerContent {
    constructor(host) {
        this.h = host; this.mode = 'content'; this.scope = 'all';
        this.rules = [{ find: '', replace: '' }]; this.excluded = new Set(); this.rows = []; this.groups = [];
        this.revision = 0; this.busy = false; this.loaded = false; this.combinations = {};
        if (!host?.store || typeof host.store.get !== 'function' || typeof host.store.set !== 'function') {
            throw Error('Organizer 内容工具缺少 Core 管理的规则存储。');
        }
        if (!host?.window?.AbortController || !host?.signal || host.signal.aborted) {
            throw Error('Organizer 内容工具缺少有效的模块生命周期。');
        }
        this.store = host.store;
        this.controller = new host.window.AbortController();
        this.signal = this.controller.signal;
        this.disposed = false;
        this.node = (tag, cls = '', text = '') => host.node(tag, cls, text);
        this.button = (text, action, icon = '') => {
            const button = host.button(text, () => void this.run(action));
            if (icon) {
                const glyph = this.node('i', 'fa-solid ' + icon);
                glyph.setAttribute('aria-hidden', 'true');
                button.prepend(glyph);
            }
            return button;
        };
        this.searchWrapHadFlex1 = host.searchWrap.classList.contains('flex1');
        this.previousSearch = {
            value: host.search.value,
            placeholder: host.search.getAttribute('placeholder'),
            ariaLabel: host.search.getAttribute('aria-label'),
        };
        this.previousStatus = host.status.textContent;
        this.hostAbortListener = () => this.dispose();
        host.signal.addEventListener('abort', this.hostAbortListener, { once: true });
        this.mount();
    }
    get active() { return this.mode === 'content'; }
    context() { return this.h.context(); }
    async api(name, body = {}) {
        if (this.disposed) throw Error('Organizer 内容工具已关闭。');
        this.clientPromise ||= this.h.createClient(this.signal).catch(error => { this.clientPromise = null; throw error; });
        this.client = await this.clientPromise;
        if (this.disposed) throw Error('Organizer 内容工具已关闭。');
        return this.client.call(name, body);
    }
    delay(milliseconds) {
        return new Promise(resolve => {
            let settled = false;
            let timer = 0;
            const finish = () => {
                if (settled) return;
                settled = true;
                if (timer) this.h.window.clearTimeout(timer);
                this.signal.removeEventListener('abort', finish);
                resolve();
            };
            timer = this.h.window.setTimeout(finish, milliseconds);
            this.signal.addEventListener('abort', finish, { once: true });
        });
    }
    message(text) { this.messageText = text; if (this.active && !this.disposed) this.h.status.textContent = text; }
    async run(action) {
        if (this.busy || this.disposed) return;
        try { await action(); } catch (error) { this.message(error.message); }
    }
    disclosureSummary(text = '', meta = '') {
        const summary = this.node('summary', 'flex-container alignItemsCenter');
        const icon = this.node('i', 'fa-solid fa-chevron-right tle-content-chevron');
        icon.setAttribute('aria-hidden', 'true');
        summary.append(icon);
        if (text) summary.append(this.node('span', 'tle-content-disclosure-label', text));
        if (meta) summary.append(this.node('small', '', meta));
        return summary;
    }
    mount() {
        const n = this.node;
        this.searchRow = n('div', 'tle-content-search-row');
        this.replace = n('input', 'text_pole flex1'); this.replace.type = 'text'; this.replace.size = 1; this.replace.placeholder = '留空删除匹配文本'; this.replace.setAttribute('aria-label', '替换为');
        this.replace.addEventListener('input', () => { this.rules[0].replace = this.replace.value; this.invalidate(); void this.persist().catch(() => {}); }, { signal: this.signal });
        this.findRow = n('div', 'tle-content-find-row');
        this.h.searchWrap.classList.add('flex1');
        this.replaceRow = n('div', 'tle-content-replace-row');
        this.controls = n('div', 'tle-content-controls');
        const actions = n('div', 'tle-content-action-row');
        this.scopeSelect = n('select', 'text_pole tle-content-scope-select');
        this.scopeSelect.hidden = true;
        this.scopeSelect.setAttribute('aria-label', '内容搜索范围');
        this.scopeControl = n('div', 'tle-content-scope-control');
        this.scopeControl.setAttribute('role', 'group');
        this.scopeControl.setAttribute('aria-label', '扫描范围');
        this.scopeButtons = new Map();
        for (const [value, label] of [['all', '全部资源'], ['filtered', '当前筛选'], ['selected', '已选 (0)']]) {
            const o = n('option', '', label); o.value = value; this.scopeSelect.append(o);
            const button = this.button(label, () => {
                this.scopeSelect.value = value;
                this.scopeSelect.dispatchEvent(new this.h.window.Event('change'));
            });
            button.dataset.scope = value;
            this.scopeButtons.set(value, button);
            this.scopeControl.append(button);
        }
        this.scopeControl.append(this.scopeSelect);
        this.scopeSelect.addEventListener('change', () => {
            this.scope = this.scopeSelect.value; this.syncScope(); this.invalidate();
        }, { signal: this.signal });
        this.findButton = this.button('立即查找', () => this.scan(), 'fa-magnifying-glass');
        this.previewButton = this.button('预览替换', () => this.preview(), 'fa-eye'); this.previewButton.disabled = true;
        this.findRow.append(this.h.searchWrap);
        const replaceLabel = n('label', 'tle-content-field flex1');
        replaceLabel.append(this.replace);
        const swap = this.button('', async () => {
            const rule = this.rules[0];
            [rule.find, rule.replace] = [rule.replace, rule.find];
            this.syncInputs(); this.invalidate(); await this.persist();
        }, 'fa-arrow-right-arrow-left');
        swap.classList.add('tle-content-swap');
        swap.title = '交换查找与替换内容';
        swap.setAttribute('aria-label', swap.title);
        this.replaceRow.append(replaceLabel, swap);
        const heading = n('div', 'tle-content-section-heading');
        const title = n('strong', '', '查找与替换');
        const titleIcon = n('i', 'fa-solid fa-magnifying-glass');
        titleIcon.setAttribute('aria-hidden', 'true');
        title.prepend(titleIcon);
        heading.append(title, n('small', '', 'Aa 区分大小写'));
        const primary = n('div', 'tle-content-primary-actions');
        primary.append(this.findButton, this.previewButton);
        this.searchRow.append(heading, this.findRow, this.replaceRow);
        this.h.search.placeholder = '查找内容（普通文本）…';
        this.h.search.setAttribute('aria-label', '查找内容');
        this.h.search.addEventListener('input', () => this.onInput(), { signal: this.signal });
        this.cancelButton = this.h.button('取消扫描', () => { this.cancelled = true; if (this.jobId) void this.api('cancel', { id: this.jobId }).catch(e => this.message(e.message)); }); this.cancelButton.hidden = true;
        this.backupButton = this.button('备份与恢复', () => this.backups(), 'fa-clock-rotate-left');
        this.backupButton.classList.add('tle-content-backup-button');
        this.backupFooter = n('footer', 'tle-content-backup-footer');
        const backupCopy = n('div', 'tle-content-backup-copy');
        backupCopy.append(
            n('strong', 'tle-content-backup-title', '替换前自动备份'),
            n('small', 'tle-content-backup-subtext', '执行替换前会创建可恢复快照。'),
        );
        this.backupFooter.append(backupCopy, this.backupButton);
        actions.append(this.cancelButton);
        this.ruleDetails = n('details', 'tle-content-rule-details');
        const ruleSummary = this.disclosureSummary('多规则组合', '批量替换');
        this.ruleCount = n('small', 'tle-content-rule-count', '0 条');
        ruleSummary.insertBefore(this.ruleCount, ruleSummary.lastElementChild);
        this.ruleDetails.append(ruleSummary);
        this.addRuleButton = this.button('添加规则', () => { if (this.rules.length >= 200) throw Error('最多 200 条规则。'); this.rules.push({ find: '', replace: '' }); this.invalidate(); this.renderRules();
            this.ruleRows.lastElementChild?.querySelector('input')?.focus();
        }, 'fa-plus');
        this.ruleRows = n('div', 'tle-content-rule-list');
        this.comboCreateRow = n('div', 'tle-content-rule-toolbar tle-content-rule-create');
        this.comboName = n('input', 'text_pole flex1'); this.comboName.placeholder = '规则组合名称'; this.comboName.setAttribute('aria-label', '规则组合名称');
        this.saveComboButton = this.button('保存组合', async () => {
            validateRules(this.rules, { searchOnly: true }); const name = this.comboName.value.trim();
            if (!name || ['__proto__', 'prototype', 'constructor'].includes(name)) throw Error('请输入有效的规则组合名称。');
            this.combinations[name] = structuredClone(this.rules); await this.persist(); this.renderCombinations(); this.message('规则组合已保存。');
        });
        this.comboCreateRow.append(this.comboName, this.saveComboButton);
        this.comboManageRow = n('div', 'tle-content-rule-toolbar tle-content-rule-manage');
        this.comboSelect = n('select', 'text_pole flex1'); this.comboSelect.setAttribute('aria-label', '规则组合');
        this.loadComboButton = this.button('载入组合', async () => {
            const rules = this.combinations[this.comboSelect.value]; if (!rules) throw Error('请选择组合。');
            validateRules(rules, { searchOnly: true }); this.rules = structuredClone(rules); this.syncInputs(); this.invalidate(); await this.persist();
        });
        this.deleteComboButton = this.button('删除组合', async () => { delete this.combinations[this.comboSelect.value]; await this.persist(); this.renderCombinations(); });
        this.comboManageRow.append(this.comboSelect, this.loadComboButton, this.deleteComboButton);
        this.comboSelect.addEventListener('change', () => this.syncComboButtons(), { signal: this.signal });
        this.paths = n('textarea', 'text_pole tle-content-rule-paths'); this.paths.rows = 2;
        this.paths.placeholder = '{"user/files/文件.json":[["content"]]}'; this.paths.setAttribute('aria-label', '指定 JSON/YAML 文件允许修改的字段路径');
        this.paths.addEventListener('input', () => { this.invalidate(); void this.persist().catch(() => {}); }, { signal: this.signal });
        this.ruleHelp = n('small', 'tle-content-rule-help', 'JSON/YAML 仅扫描明确指定路径；未知字段不会递归修改。普通文本规则区分大小写，重叠优先长匹配，同长度按规则顺序。');
        this.pathsLabel = n('label', 'tle-content-path-field');
        this.pathsLabel.append(n('span', 'tle-content-field-label', 'JSON/YAML 字段路径限制（可选）'), this.paths);
        const ruleBody = n('div', 'tle-content-rule-body');
        const ruleHeading = n('div', 'tle-content-section-heading');
        ruleHeading.append(n('strong', '', '附加规则'), this.addRuleButton);
        ruleBody.append(this.comboCreateRow, this.comboManageRow, ruleHeading, this.ruleRows);
        this.ruleDetails.append(ruleBody);
        this.pathDetails = n('details', 'tle-content-path-details');
        const pathBody = n('div', 'tle-content-rule-body');
        pathBody.append(this.pathsLabel, this.ruleHelp);
        this.pathDetails.append(this.disclosureSummary('JSON / YAML 路径白名单', '高级'), pathBody);
        this.selectionTools = n('div', 'tle-content-selection-tools flex-container flexWrap');
        this.selectionTools.append(this.button('全选当前结果', () => this.selectAll(true)), this.button('取消全选', () => this.selectAll(false)));
        this.confirm = n('div', 'tle-quick-transfer-confirm tle-content-confirm'); this.confirm.hidden = true;
        this.confirmText = n('p'); this.applyButton = this.button('确认替换', () => this.apply());
        const confirmActions = n('div', 'flex-container');
        confirmActions.append(this.button('返回选择', () => { this.previewed = false; this.confirm.hidden = true; this.renderList(); }), this.applyButton);
        this.confirm.append(this.confirmText, confirmActions);
        this.capabilities = n('div', 'tle-content-capabilities');
        this.binding = n('div', 'tle-content-binding'); this.binding.hidden = true;
        pathBody.append(this.capabilities);
        const scopeCard = n('div', 'tle-content-scope-card');
        const scopeHeading = n('div', 'tle-content-section-heading');
        scopeHeading.append(n('small', '', '扫描范围'), n('small', '', '仅支持的资源'));
        scopeCard.append(scopeHeading, this.scopeControl);
        const safety = n('small', 'tle-content-rule-help', '查找只读取资源；确认替换前重新校验并创建备份。');
        this.searchRow.append(scopeCard, primary, actions, safety);
        this.controls.append(this.ruleDetails, this.pathDetails, this.binding);
        this.renderCombinations(); this.syncScope();
    }
    async activate() {
        if (this.loaded || this.disposed) return;
        this.lock(true);
        try { await this.loadConfig(); if (this.active) { this.syncInputs(); this.h.render(); } }
        finally { this.lock(false); }
    }
    onInput() { this.rules[0].find = this.h.search.value; this.invalidate(); void this.persist().catch(() => {}); }
    async loadConfig() {
        const account = this.context().accountStorage;
        if (!account) throw Error('酒馆账号接口未就绪，无法读取规则组合。');
        let namespace = account.getItem('global-batch-replace-browser-key');
        if (!namespace) { namespace = this.h.window.crypto.randomUUID(); account.setItem('global-batch-replace-browser-key', namespace); }
        this.key = `gbr:${namespace}:batch-config`;
        const saved = await this.store.get(this.key) || {};
        if (saved.rules?.length) {
            if (saved.rules.some(r => r.find)) validateRules(saved.rules.filter(r => r.find), { searchOnly: true });
            this.rules = saved.rules;
        }
        this.combinations = saved.combinations || {}; this.savedConfig = saved;
        this.paths.value = saved.organizerPaths || ''; this.loaded = true; this.renderCombinations();
    }
    async persist() {
        if (!this.loaded) return;
        try {
            // Preserve independent extension preferences and existing combinations.
            const saved = await this.store.get(this.key) || this.savedConfig || {};
            await this.store.set(this.key, { ...saved, rules: this.rules, combinations: this.combinations, organizerPaths: this.paths.value });
        } catch (error) { this.message('规则保存失败：' + error.message); throw error; }
    }
    syncComboButtons() {
        const missing = !Object.hasOwn(this.combinations, this.comboSelect.value);
        this.loadComboButton.disabled = this.deleteComboButton.disabled = this.busy || missing;
    }
    renderCombinations() {
        this.comboSelect.replaceChildren();
        for (const name of ['', ...Object.keys(this.combinations)]) { const o = this.node('option', '', name || '选择规则组合'); o.value = name; this.comboSelect.append(o); }
        this.syncComboButtons();
    }
    syncInputs() { this.h.search.value = this.rules[0].find; this.replace.value = this.rules[0].replace; this.renderRules(); }
    renderRules() {
        this.ruleRows.replaceChildren();
        this.ruleCount.textContent = Math.max(0, this.rules.length - 1) + ' 条';
        this.rules.slice(1).forEach((rule, i) => {
            const row = this.node('div', 'tle-content-rule flex-container flexWrap alignItemsCenter');
            const find = this.node('input', 'text_pole flex1'), replace = this.node('input', 'text_pole flex1');
            find.type = replace.type = 'text'; find.placeholder = '查找内容'; replace.placeholder = '替换为'; find.value = rule.find; replace.value = rule.replace;
            find.setAttribute('aria-label', `规则 ${i + 2} 查找内容`); replace.setAttribute('aria-label', `规则 ${i + 2} 替换内容`);
            find.addEventListener('input', () => { rule.find = find.value; this.invalidate(); void this.persist().catch(() => {}); }, { signal: this.signal });
            replace.addEventListener('input', () => { rule.replace = replace.value; this.invalidate(); void this.persist().catch(() => {}); }, { signal: this.signal });
            row.append(find, replace, this.button('删除规则', async () => { this.rules.splice(i + 1, 1); this.invalidate(); this.renderRules(); await this.persist(); })); this.ruleRows.append(row);
        });
    }
    syncScope({ preserveUnavailable = false } = {}) {
        const state = this.h.scopeState();
        const selected = state.selected || new Set();
        const filtered = state.filtered || [];
        const filteredOption = this.scopeSelect.querySelector('[value="filtered"]');
        const selectedOption = this.scopeSelect.querySelector('[value="selected"]');
        filteredOption.disabled = !filtered.length;
        selectedOption.disabled = !selected.size;
        if (!preserveUnavailable &&
            (this.scope === 'filtered' && !filtered.length || this.scope === 'selected' && !selected.size)) {
            this.scope = 'all';
            this.scopeSelect.value = 'all';
            this.invalidate();
        }
        for (const [value, button] of this.scopeButtons) {
            const active = value === this.scope;
            button.setAttribute('aria-pressed', String(active));
            button.classList.toggle('active', active);
            button.disabled = this.busy || (value === 'filtered' && !filtered.length) || (value === 'selected' && !selected.size);
            if (value === 'selected') button.textContent = '已选 (' + selected.size + ')';
        }
    }
    contextChanged() { this.syncScope(); if (this.scope !== 'all') this.invalidate(); }
    invalidate() {
        this.revision++; this.previewed = false; this.confirm.hidden = true; this.previewButton.disabled = true;
        this.snapshot = null; this.rows = []; this.groups = []; this.excluded.clear(); this.backupView = null;
        if (this.active) { this.message('输入或范围已变化，请重新查找。'); this.h.render(); }
    }
    lock(value) {
        this.busy = value; this.h.lock(value);
        // Preview replaces the rows while locked. Lock the containers so the new
        // selection controls become interactive when the operation finishes.
        this.h.list.inert = value;
        this.confirm.inert = value;
        for (const el of [...this.searchRow.querySelectorAll('input,select,button'), ...this.controls.querySelectorAll('input,select,textarea,button'), ...this.backupFooter.querySelectorAll('input,select,button'), ...this.selectionTools.querySelectorAll('input,select,button')]) {
            if (value) {
                if (el.dataset.contentDisabled === undefined) el.dataset.contentDisabled = String(el.disabled);
                el.disabled = true;
            } else if (el.dataset.contentDisabled !== undefined) {
                el.disabled = el.dataset.contentDisabled === 'true';
                delete el.dataset.contentDisabled;
            }
        }
        this.cancelButton.hidden = !value || this.writing || !this.loaded; this.cancelButton.disabled = false;
        if (!value) { this.syncComboButtons(); this.previewButton.disabled = !this.snapshot || !this.rows.some(r => !this.excluded.has(r.id)); this.syncScope(); }
    }
    async inventory() {
        const inventory = await this.api('inventory'); this.inventoryData = inventory; this.h.setInventory?.(inventory); this.syncScope({ preserveUnavailable: true });
        this.capabilities.textContent = this.client.host === 'tt'
            ? 'TT 原生适配：身份、聊天、角色设定、开场白、世界书。预设、提示词、正则和指定文件暂不支持。'
            : 'PC 服务端适配 · 修改前备份，提交前后校验。请先保存原编辑器，执行期间暂停其他窗口编辑。';
        this.binding.replaceChildren(); this.binding.hidden = !inventory.datasetBinding;
        if (inventory.datasetBinding) {
            const b = inventory.datasetBinding;
            this.binding.append(this.node('p', '', `资料集待登记：当前 ${b.currentRoot}；原目录 ${b.previousRoot}。旧备份将保留并隔离恢复。`),
                this.button('确认登记当前资料集', async () => { await this.api('register-dataset', { confirm: true, previousId: b.previousId, root: b.currentRoot }); this.invalidate(); await this.inventory(); this.message('资料集已登记，请重新查找。'); }));
            throw Error('请先核对目录并确认登记当前资料集。');
        }
        return inventory;
    }
    async collect(searchOnly, options, rules) {
        const { id } = await this.api('scan', { ...options, rules, searchOnly }); this.jobId = id;
        if (this.cancelled) await this.api('cancel', { id });
        let snapshot;
        do {
            snapshot = await this.api('status', { id });
            this.message(`已扫描 ${snapshot.scanned}/${snapshot.total} 份数据，${snapshot.matches} 处匹配。`);
            if (snapshot.status === 'scanning') await this.delay(100);
        } while (snapshot.status === 'scanning' && !this.disposed);
        if (this.disposed || snapshot.status !== 'ready') throw Error(snapshot.error || '扫描已取消，未修改资料。');
        // Upstream v1.1.0 keeps file hashes inside the server job, not in status.
        // Missing optional hashes must never prevent a read-only search.
        const rows = [];
        for (const file of snapshot.files) {
            for (let offset = 0; offset < file.count;) {
                if (this.cancelled || this.disposed) throw Error('已取消，未修改资料。');
                const page = await this.api('preview', { id, fileId: file.id, offset });
                if (!page.rows.length) throw Error('匹配分页不完整，请重新查找。');
                rows.push(...page.rows.map(row => ({ ...row, fileId: file.id }))); offset += page.rows.length;
            }
        }
        return { snapshot, rows, id };
    }
    async scan() {
        if (!this.active) return;
        const { rules } = validateRules(this.rules, { searchOnly: true });
        this.invalidate(); this.cancelled = false; this.lock(true);
        try {
            const inventory = await this.inventory(); const current = this.h.scopeState();
            const paths = JSON.parse(this.paths.value || '{}');
            this.options = resolveScope(inventory, this.scope, current.module, this.scope === 'selected' ? current.entries : current.filtered, current.selected, paths);
            const result = await this.collect(true, this.options, rules);
            this.snapshot = result.snapshot; this.rows = result.rows; this.jobId = result.id; this.scanRules = structuredClone(rules);
            this.groupResults(); await this.persist(); this.message(this.summary()); this.h.render();
        } finally { this.lock(false); }
    }
    groupResults() {
        const resources = new Map(this.inventoryData.resources.map(r => [r.id, r])); const groups = new Map();
        const current = this.h.scopeState(), catalogs = { [current.module]: current.entries };
        for (const row of this.rows) {
            const resource = resources.get(row.fileId); if (!resource) throw Error('扫描资源描述缺失，请刷新。');
            const d = describeResource(resource, row.owner, row.scope, catalogs);
            if (d.module === 'persona' && !(catalogs.persona || []).some(e => e.key === d.key)) d.label = this.inventoryData.owners.find(o => o.type === 'persona' && o.id === row.owner)?.label || row.label;
            if (!groups.has(d.contentKey)) groups.set(d.contentKey, { ...d, rows: [] });
            groups.get(d.contentKey).rows.push(row);
        }
        this.groups = [...groups.values()];
    }
    summary() {
        const selected = this.rows.filter(r => !this.excluded.has(r.id));
        const count = this.groups.filter(g => g.rows.some(r => !this.excluded.has(r.id))).length;
        return `${this.groups.length} 个资源 · ${this.rows.length} 处匹配 · 已选 ${count} 个资源、${selected.length} 处 · 排除 ${this.rows.length - selected.length} 处`;
    }
    selectAll(selected) { this.excluded = new Set(selected ? [] : this.rows.map(r => r.id)); this.selectionChanged(); }
    selectRows(rows, selected) { rows.forEach(r => selected ? this.excluded.delete(r.id) : this.excluded.add(r.id)); this.selectionChanged(); }
    resultSections() {
        const titles = { character: '角色卡', chats: '聊天记录', world: '世界书', persona: '用户身份', presets: '预设', prompts: '提示词', regex: '正则', other: '其他文件' };
        const sections = new Map(Object.entries(titles).map(([key, title]) => [key, { key, title, groups: [], rows: [] }]));
        for (const group of this.groups) {
            const parts = new Map();
            for (const row of group.rows) {
                const type = row.scope === 'greetings' ? 'character' : Object.hasOwn(titles, row.scope) ? row.scope : 'other';
                if (!parts.has(type)) parts.set(type, []);
                parts.get(type).push(row);
            }
            for (const [type, rows] of parts) { const section = sections.get(type); section.groups.push({ ...group, rows }); section.rows.push(...rows); }
        }
        return [...sections.values()].filter(section => section.rows.length);
    }
    selectionChanged() { this.previewed = false; this.confirm.hidden = true; this.message(this.summary()); this.previewButton.disabled = !this.rows.some(r => !this.excluded.has(r.id)); this.renderList(); }
    async preview() {
        if (!this.snapshot || !this.rows.some(r => !this.excluded.has(r.id))) throw Error('请先查找并选择匹配项。');
        const original = this.snapshot; this.cancelled = false; this.lock(true);
        try {
            // A separate writable job is created only by the explicit preview action.
            const next = await this.collect(false, this.options, this.scanRules);
            const previous = new Map(original.files.map(f => [f.id, f.beforeHash]));
            if (next.snapshot.files.some(f => !previous.has(f.id) || (previous.get(f.id) && f.beforeHash && previous.get(f.id) !== f.beforeHash))) {
                this.invalidate(); throw Error('资料在查找后发生变化，请重新查找和选择；未写入资料。');
            }
            const nextIds = new Set(next.rows.map(r => r.id));
            const foundIds = new Set(this.rows.map(r => r.id));
            if (next.rows.some(r => !foundIds.has(r.id))) { this.invalidate(); throw Error('预览出现新的匹配，请移除前后相同的重叠规则后重新查找和选择。'); }
            const expected = this.rows.filter(r => this.scanRules[r.rule].find !== this.scanRules[r.rule].replace);
            if (expected.some(r => !nextIds.has(r.id))) { this.invalidate(); throw Error('匹配在查找后发生变化，请重新查找。'); }
            // Compare the upstream preview contract as well as IDs: its IDs encode
            // location, not the surrounding text. The writable job still performs
            // upstream's full-file hash checks before backup, commit and reread.
            const oldRows = new Map(this.rows.map(r => [r.id, r]));
            if (next.rows.some(r => {
                const old = oldRows.get(r.id);
                return old.fileId !== r.fileId || old.field !== r.field || old.start !== r.start || old.context.text !== r.context.text || old.context.leading !== r.context.leading || old.context.trailing !== r.context.trailing;
            })) { this.invalidate(); throw Error('匹配内容在查找后发生变化，请重新查找；未写入资料。'); }
            this.snapshot = next.snapshot; this.rows = next.rows; this.jobId = next.id;
            this.excluded = new Set([...this.excluded].filter(id => nextIds.has(id))); this.groupResults();
            const chosen = this.rows.filter(r => !this.excluded.has(r.id)); if (!chosen.length) throw Error('所选匹配没有实际变化。');
            this.previewed = true; this.previewRevision = this.revision;
            const deletion = chosen.every(r => this.scanRules[r.rule].replace === '');
            const resourceCount = this.groups.filter(g => g.rows.some(r => !this.excluded.has(r.id))).length;
            this.confirmText.textContent = deletion ? `即将删除 ${chosen.length} 处匹配文本，涉及 ${resourceCount} 个资源。` : `即将替换 ${chosen.length} 处匹配文本，涉及 ${resourceCount} 个资源。`;
            this.confirmText.textContent += ` 已排除 ${this.rows.length - chosen.length} 处。确认后先备份并校验，结束后重新载入酒馆以刷新原生缓存。`;
            this.applyButton.textContent = deletion ? '确认删除匹配文本' : '确认替换'; this.confirm.hidden = false;
            this.message(this.summary()); this.renderList();
        } finally { this.lock(false); }
    }
    async apply() {
        if (!this.previewed || this.previewRevision !== this.revision || this.confirm.hidden) throw Error('必须先预览当前选择，再确认执行。');
        if (this.context().isGenerating || this.context().streamingProcessor) throw Error('请先等待回复生成结束。');
        this.writing = true; this.lock(true);
        try {
            const result = await this.api('apply', { id: this.jobId, excludedMatches: [...this.excluded], excludedFiles: [] });
            await this.afterWrite(`成功 ${result.matches} 处，${result.files} 份数据；失败 0。备份编号：${result.id}。`);
        } catch (error) {
            const count = this.groups.filter(g => g.rows.some(r => !this.excluded.has(r.id))).length;
            await this.afterWrite(`已确认成功 0 个资源，失败或中止 ${count} 个资源：${error.message}。恢复状态及需人工检查项见备份逐项记录。`);
        } finally { this.writing = false; /* Reload is required before any other operation. */ }
    }
    async afterWrite(message) {
        this.previewed = false; this.confirm.hidden = true; this.snapshot = null;
        this.h.saveResume(message); this.message(message + ' 正在刷新酒馆与整理侠资源。');
        try { await this.persist(); } finally { this.h.reload(); }
    }
    renderList() {
        if (!this.active || this.disposed) return;
        this.selectionTools.hidden = !this.snapshot || !!this.backupView;
        if (this.backupView) {
            this.h.list.replaceChildren(this.backupView);
            this.h.status.textContent = this.backupNotice || '备份与恢复';
            return;
        }
        const list = this.h.list, scroll = list.scrollTop;
        const open = new Set([...list.querySelectorAll('[data-content-key][open]')].map(d => d.dataset.contentKey));
        const closedSections = new Set([...list.querySelectorAll('[data-content-section]:not([open])')].map(d => d.dataset.contentSection));
        list.replaceChildren();
        for (const section of this.resultSections()) {
            const sectionNode = this.node('details'); sectionNode.dataset.contentSection = section.key; sectionNode.open = !closedSections.has(section.key);
            const sectionSummary = this.disclosureSummary();
            const sectionCheck = this.node('input'); sectionCheck.type = 'checkbox';
            const sectionSelected = section.rows.filter(r => !this.excluded.has(r.id)).length;
            sectionCheck.checked = sectionSelected === section.rows.length; sectionCheck.indeterminate = sectionSelected > 0 && sectionSelected < section.rows.length;
            sectionCheck.setAttribute('aria-label', `选择${section.title}全部匹配`);
            sectionCheck.addEventListener('click', e => e.stopPropagation(), { signal: this.signal });
            sectionCheck.addEventListener('change', () => this.selectRows(section.rows, sectionCheck.checked), { signal: this.signal });
            const sectionLabel = this.node('span', 'inline-flex alignItemsCenter');
            sectionLabel.append(sectionCheck, this.node('strong', '', ` ${section.title} · ${section.groups.length} 个资源 · 已选 ${sectionSelected}/${section.rows.length} 处`));
            sectionSummary.append(sectionLabel);
            const sectionTools = this.node('div', 'tle-content-inline-actions');
            sectionTools.append(this.button('全选本组', () => this.selectRows(section.rows, true)), this.button('取消本组', () => this.selectRows(section.rows, false)));
            sectionNode.append(sectionSummary, sectionTools); list.append(sectionNode);
        for (const group of section.groups) {
            const contentKey = JSON.stringify([section.key, group.contentKey]);
            const details = this.node('details'); details.dataset.contentKey = contentKey; details.open = this.previewed || open.has(contentKey);
            const chosen = group.rows.filter(r => !this.excluded.has(r.id));
            const summary = this.h.resourceRow(group, { checked: chosen.length === group.rows.length, indeterminate: chosen.length > 0 && chosen.length < group.rows.length,
                detail: `${group.rows.length} 处匹配 · ${[...new Set(group.rows.map(r => r.field))].join('、')}`,
                onSelect: checked => { group.rows.forEach(r => checked ? this.excluded.delete(r.id) : this.excluded.add(r.id)); this.selectionChanged(); } });
            details.append(summary);
            const matches = this.node('div', 'tle-content-matches'); details.append(matches);
            let shown = 0;
            const append = () => {
                matches.querySelector('[data-more]')?.remove();
                for (const row of group.rows.slice(shown, shown + 100)) {
                    const item = this.node('div', 'tle-content-match'); const label = this.node('label', 'checkbox_label');
                    const check = this.node('input', 'tle-quick-item-check'); check.type = 'checkbox'; check.checked = !this.excluded.has(row.id);
                    check.addEventListener('change', () => { check.checked ? this.excluded.delete(row.id) : this.excluded.add(row.id); this.selectionChanged(); }, { signal: this.signal });
                    label.append(check, this.node('span', '', `${row.label} · ${row.field} · 位置 ${row.start + 1} · 规则 ${row.rule + 1}`)); item.append(label);
                    const p = previewSegments(row.context, row.id, this.scanRules, this.excluded);
                    item.append(this.node('div', 'tle-content-text', '原文：' + p.prefix + p.before + p.suffix));
                    if (this.previewed) item.append(this.node('div', 'tle-content-text', '改后：' + p.afterPrefix + p.after + p.afterSuffix));
                    matches.append(item);
                }
                shown += 100;
                if (shown < group.rows.length) { const more = this.button('加载后续匹配', append); more.dataset.more = ''; matches.append(more); }
            };
            details.addEventListener('toggle', () => { if (details.open && !shown) append(); }, { signal: this.signal });
            if (details.open) append();
            sectionNode.append(details);
        }
        }
        if (!this.groups.length) list.append(this.node('p', 'tle-quick-empty', this.snapshot ? '没有命中。' : '输入查找内容后点击「立即查找」。'));
        if (this.snapshot?.skipped?.length) {
            const skipped = this.node('details'); skipped.append(this.disclosureSummary(`跳过 ${this.snapshot.skipped.length} 项（查看原因）`));
            for (const s of this.snapshot.skipped) skipped.append(this.node('p', '', `${s.path}：${s.error}`)); list.append(skipped);
        }
        for (const warning of this.snapshot?.warnings || []) list.append(this.node('small', '', warning));
        list.scrollTop = scroll; this.message(this.messageText || '请查找内容。');
    }
    dispose() {
        if (this.disposed) return false;
        const client = this.client;
        const clientPromise = this.clientPromise;
        const jobId = this.jobId;
        this.disposed = true;
        this.cancelled = true;
        this.revision++;
        if (jobId && client?.call) void client.call('cancel', { id: jobId }).catch(() => {});
        if (client?.destroy) { try { client.destroy(); } catch {} }
        if (clientPromise) void clientPromise.then(value => value?.destroy?.()).catch(() => {});
        try { this.controller.abort(); } catch {}
        try { this.h.signal.removeEventListener('abort', this.hostAbortListener); } catch {}
        try { this.store.close?.(); } catch {}
        try { this.h.lock(false); } catch {}
        try { this.searchRow.remove(); this.controls.remove(); this.backupFooter.remove(); this.confirm.remove(); this.selectionTools.remove(); } catch {}
        try { this.h.list.replaceChildren(); } catch {}
        try {
            this.h.search.value = this.previousSearch.value;
            if (this.previousSearch.placeholder == null) this.h.search.removeAttribute('placeholder');
            else this.h.search.setAttribute('placeholder', this.previousSearch.placeholder);
            if (this.previousSearch.ariaLabel == null) this.h.search.removeAttribute('aria-label');
            else this.h.search.setAttribute('aria-label', this.previousSearch.ariaLabel);
            if (!this.searchWrapHadFlex1) this.h.searchWrap.classList.remove('flex1');
            this.h.status.textContent = this.previousStatus;
        } catch {}
        return true;
    }
    async backups(notice = '') {
        await this.inventory(); this.previewed = false; this.confirm.hidden = true;
        const backups = await this.api('backups'), area = this.node('div', 'tle-content-backups');
        this.backupView = area; this.backupNotice = notice;
        const toolbar = this.node('div', 'tle-content-inline-actions');
        area.append(toolbar);
        toolbar.append(this.button('返回内容结果', () => { this.backupView = null; this.renderList(); }));
        const input = this.node('input'); input.type = 'file'; input.accept = '.zip,application/zip'; input.hidden = true;
        input.addEventListener('change', () => void this.run(async () => {
            const file = input.files?.[0]; if (!file) return;
            this.lock(true);
            try { const result = await this.client.importBackup(file); await this.backups(`备份 ${result.id} 已校验并导入，未恢复资料。`); }
            finally { input.value = ''; this.lock(false); }
        }), { signal: this.signal });
        const extended = this.client.host === 'tt' || this.inventoryData.capabilities?.selectedRestore === true;
        if (this.client.host === 'tt' || this.inventoryData.capabilities?.zipImport === true) toolbar.append(input, this.button('导入备份 ZIP', () => input.click()));
        else area.append(this.node('small', '', '原版服务端支持查找、替换、备份导出与整份恢复；ZIP 导入及按文件恢复需配套插件。'));
        const states = { complete: '已完成', restored: '已恢复', aborted: '执行中止', 'partially-restored': '部分恢复', conflict: '冲突', committed: '已修改', unchanged: '未改变', pending: '待提交', 'needs-attention': '需检查', foreign: '其他资料集，仅下载', unreadable: '清单无法读取' };
        for (const backup of backups) {
            const details = this.node('details'); details.append(this.disclosureSummary(`${backup.created || backup.id} · ${states[backup.status] || backup.status}`));
            const chosen = new Set((backup.files || []).map(f => f.path));
            const confirmation = this.node('div'); confirmation.hidden = true;
            for (const f of backup.files || []) {
                const label = this.node('label', 'checkbox_label'), check = this.node('input'); check.type = 'checkbox'; check.checked = true;
                check.disabled = !extended;
                check.addEventListener('change', () => { check.checked ? chosen.add(f.path) : chosen.delete(f.path); confirmation.hidden = true; }, { signal: this.signal });
                label.append(check, this.node('span', '', `${f.path} · ${states[f.state] || f.state}${f.error ? ' · ' + f.error : ''}`)); details.append(label);
            }
            if (backup.error) details.append(this.node('p', '', backup.error));
            const actions = this.node('div', 'tle-content-inline-actions');
            details.append(actions);
            if (backup.status !== 'unreadable') actions.append(this.button('导出完整 ZIP', async () => {
                const blob = await this.client.download(backup.id); await this.h.download(blob, `global-batch-replace-backup-${backup.id}.zip`, this.client.host);
                this.message('备份 ZIP 已导出。');
            }));
            if (!['unreadable', 'foreign'].includes(backup.status)) {
                const restore = async preserveConflicts => {
                    if (!chosen.size) throw Error('请选择要恢复的资源。');
                    if (this.context().isGenerating || this.context().streamingProcessor) throw Error('请等待回复生成结束。');
                    this.writing = true; this.lock(true);
                    try {
                        const result = await this.api('restore', { id: backup.id, ...(extended ? { paths: [...chosen] } : {}), preserveConflicts });
                        if (result.needsConfirmation) {
                            confirmation.replaceChildren(this.node('p', '', `以下项目存在冲突：${result.conflicts.join('、')}。尚未恢复。`), this.button('保留冲突，仅恢复其余所选资源', () => restore(true)));
                            confirmation.lastElementChild.classList.add('tle-content-long-action');
                        } else await this.afterWrite(`已恢复 ${result.restored} 份数据，保留 ${result.conflicts.length} 个冲突。`);
                    } catch (e) { await this.afterWrite('恢复未完成：' + e.message); }
                    finally { this.writing = false; if (this.snapshot || !this.h.reloading()) this.lock(false); }
                };
                actions.append(this.button(extended ? '恢复所选资源…' : '恢复整份备份…', () => {
                    if (!chosen.size) throw Error('请选择要恢复的资源。');
                    confirmation.replaceChildren(this.node('p', '', `确认检查并恢复所选 ${chosen.size} 份数据？`), this.button('确认检查并恢复', () => restore(false))); confirmation.hidden = false;
                }));
                details.append(confirmation);
            }
            area.append(details);
        }
        if (!backups.length) area.append(this.node('p', '', '尚无内容处理备份。'));
        this.renderList();
    }
}

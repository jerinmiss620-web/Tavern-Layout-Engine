# Stable Loader 2.0.0 候选版

本方案固定保留 Bootstrap 1.0.6，不改写永久入口脚本。正式分发使用 GitHub 仓库中的不可变产物，并由 jsDelivr、Fastly、GitHub Raw 提供公开 HTTPS 下载；不需要自有服务器、对象存储、个人密钥或用户重新导入入口脚本。

## 用户更新路径

1. 已安装 Bootstrap 1.0.6 的用户继续使用原脚本。
2. Bootstrap 读取正式的 \`loader/latest.json\`，校验并升级 Stable Loader。
3. 新 Loader 从免费镜像取得签名整包，校验 Ed25519、SHA-256、字节数及全部模块。
4. 新 Core 与 11 个功能包作为一个运行包启动；成功后事务提交，失败恢复上一份 LKG。
5. 自动更新关闭的用户保留原偏好，可手动检查和安装。

更新失败时不覆盖现有可用版本。自动下载失败进入短暂冷却；启动或提交失败进入较长冷却。保留离线整包导入、0.3.369 应急恢复、模块启停偏好和来源诊断。离线整包不是酒馆助手入口脚本，不能作为新脚本导入。

## 免费正式发行流程

PR #195 合并后，在 GitHub Actions 中手动运行 **Stable Loader 2 distribution**，选择 \`free\`：

- 完整回归、整包构建、Chromium ST/TT 宿主模拟先通过。
- 自动把内容寻址的整包提交为不可变 Git 对象。
- 为本次发行生成一次性 Ed25519 密钥，在 Loader 内固定公钥与签名；私钥只存在于构建进程内。
- 自动构建新的 Loader 补丁版本，更新离线包、签名清单和历史信任记录。
- 自动创建一个 Draft 发布 PR，不直接改动 main 的正式更新清单。
- 推送后实测 Loader 清单、Loader 源码和整包在 jsDelivr、Fastly 的公开 HTTPS、CORS、SHA-256 与字节数。

不需要配置 GitHub Secrets、S3、公开静态目录或第三方服务器。不要手工把候选文件复制到正式清单。

## 正式切换门禁

自动化模拟和 GitHub Actions 只能证明代码与 GitHub 运行器上的公开下载路径通过，不能证明目标用户网络可用。正式发布 PR 必须额外完成：

- ST Windows：现有 Bootstrap 1.0.6 无代理迁移、整包更新及 0.3.369 回退。
- ST iPhone Safari：无代理迁移、更新及回退。
- TT iPhone：无代理迁移、更新及回退。
- Raw 不可达时，jsDelivr / Fastly 至少一条可用；并确认实际设备能访问签名整包。
- 更新失败不破坏现有运行版本；重新打开酒馆后能恢复。

**在以上真实设备无代理验收完成前，自动生成的发布 PR 必须保持 Draft，不得合并正式清单。** GitHub Actions 的网络测试不能替代中国大陆网络实测。

## 本地回归命令

使用 Node 24：

\`\`\`sh
npm ci
npm test
node --test tests/runtime/*/*.test.mjs
npm run test:stable-v2
npm run build:stable-v2
CHROME_BIN=/path/to/chrome node tests/stable-v2-browser.mjs
\`\`\`

\`tests/stable-v2-browser.mjs\` 使用真实 Chromium 执行脚本、SRI、Blob 和 IndexedDB，但网络响应由测试拦截提供；它是宿主兼容模拟，不是真实 ST / TT 网络验收。

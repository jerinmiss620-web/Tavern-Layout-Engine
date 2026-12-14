# TLE 自动更新运行时

当前安装入口是 [固定 Bootstrap 1.0.6](bootstrap/TLE-Permanent-Bootstrap-1.0.6.json)。它通过 [独立清单](latest.json) 加载 Stable Loader Runtime v0.3.10；Stable Loader 通过根目录 latest.json 管理 Stable Core，具体版本以当前清单为准。

首次迁移只需最后导入一次 Bootstrap，禁用旧独立 Loader/Core 并保留备份；以后常规更新不再导入 JSON，不需要控制台命令。保留旧数据库、LKG/Previous 和用户设置。Stable Loader 与 Bootstrap 两层共用默认开启的自动安装开关；Test Loader 0.3.9 是独立测试通道，不参与静默自动安装。

更新信息和操作全部位于原有 TLE「版本与更新」折叠区域。失败保留或回滚旧版；成功以实际运行版本和可读回的持久缓存为准。

- [安装说明](bootstrap/README.md)
- [Loader 变更日志](runtime/v0.3.10/CHANGELOG.md)
- [统一发布流程](../RELEASING.md)
- [验证范围与未验证项](../VALIDATION.md)

当前推荐 Test Loader 为 **0.3.15**，仅供个人 Test 通道。它不再因 Stable Bootstrap / Stable Loader 的全局登记而拒绝启动：启用 Test 时会主动停止 Stable 更新链，并接管当前 TLE Core。Stable 与 Test 的自动恢复授权使用独立存储键；Test 每次启动都会检查 Test Core，未变化的 Core 不会重复下载。SHA-256、SRI、Core ready 与宿主健康检查仍保留；没有匹配回滚缓存时也允许 Test 更新，并尝试所有可用历史缓存。正式用户请继续使用 Bootstrap 1.0.6；Stable Loader 和 Bootstrap 不因 Test 迭代而修改。0.3.8 当前读取 `integration/phase-3.6.3-scroll-bottom-20261130/channels/test.json`；Core API v3 的 Test 功能包清单读取同一兼容分支的 `channels/test-runtime-packages.json`。`npm run release:test` 会先提交 10 个独立功能包的版本化 IIFE 产物，再生成逐包固定 Commit、SHA-256 与字节数的 Runtime Manifest，并将两份 Test 清单同步到该分支。每次 main 更新时，`.github/workflows/sync-test-feed-compat.yml` 自动合并 main，分别保留版本号较新的 Test Core 与 Runtime package Manifest；同版本若指向不同字节会停止同步，不会静默覆盖。不得删除该分支，直到新 Test Loader 与 Core 都不再依赖这些地址。自动化测试仍需要的旧 Stable/Test Loader 原始样本位于 `tests/fixtures/legacy/`。不要重新安装旧 Loader，更不要与当前 Bootstrap 同时启用。SHA-256 和固定 Commit 防止内容/地址不一致，不是发行者数字签名；信任根仍为此 GitHub 仓库.

Bootstrap 1.0.6 对临时网络失败、请求超时、未知来源中断及 HTTP 408/429/5xx 最多尝试三次，销毁/卸载立即取消，来源或 SHA-256 等安全校验失败不重试。失败后沿用独立诊断弹窗，可复制阶段、次数、错误类型、具体原因和设备 User-Agent；已有健康版本不因检查失败而被替换。不能代替尚未执行的酒馆助手脚本本身；如果无布局也无弹窗，请先检查酒馆助手是否执行脚本。

下载策略：`main/latest.json`、`main/loader/latest.json` 等可变分支清单只从 GitHub Raw 获取，失败时对同一权威源进行有界重试，不回退到可能陈旧的 CDN 分支别名；固定 Commit 的不可变源码仍优先 jsDelivr、Fastly，再回退 GitHub Raw。所有下载继续校验来源、固定 Commit、SHA-256 与 UTF-8 字节数。首次启动立即出现、至少短暂显示约 1.2 秒的非阻塞加载中提示；成功自动消失。

WebKit IndexedDB 连接错误处理：仅在明确连接断开时重建并重试一次；始终读回并校验缓存；普通配额错误不得重试或降级安全措施。

旧版 Core 首次接入 Loader 且没有 LKG 时，Runtime v0.3.10 会对 v0.3.304 / v0.3.313 使用固定历史 Commit 的官方源码建立回滚基线；源码必须通过 SHA-256、UTF-8 字节数及 IndexedDB 读回校验。其他版本或任何校验/存储失败仍不会替换当前实例。

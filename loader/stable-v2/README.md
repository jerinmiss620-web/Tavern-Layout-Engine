# Stable Loader 2.0.0 候选版

本分支保留 Bootstrap 1.0.6、现有 Stable 和 Test 清单以及 0.3.369 原始文件。仓库中的候选文件采用免费分发模式，只有通过原安装器激活新版 Loader 后才能接收相应发行包。独立对象存储是可选渠道。

## 用户会看到什么

- 现有用户继续使用 Bootstrap 1.0.6。只有在正式切换 Loader 清单后才会自动迁移。已关闭自动安装的用户保留原设置。
- 检查更新会先取得整包并核验。下载不全、镜像同版本内容冲突、签名错误时，旧实例继续工作。自动下载失败暂停十分钟，启动或提交失败暂停六小时，手动检查可立即重试。
- 在「版本与更新」中可用「导入离线整包」选择同一签名体系的 TLE-offline 文件。包含新版 Loader 的设备即使只恢复出 0.3.369，也能用这个入口。该文件不能在酒馆助手中作为新脚本导入。
- 诊断数据位于宿主窗口的 __TLE_REMOTE_LOADER_STABLE_V1__.diagnostics，delivery 记录最近 30 条来源、文件、阶段和错误，cooldown 记录失败摘要和截止时间。getInfo() 提供当前和可用修订号。

## 更新与恢复

每次发行会使用 API v3 开发源码生成整包专用 Core 入口，并把正式清单固定的全部独立模块按顺序纳入同一文件。整包内的 Core 入口和原单发 Core 不同。构建时检查常规 Core 与官方版本的字节一致性。单独发一个功能包时需增加 runtime/packages/latest.json 的 revision，保持同一 Core 版本，重新签发整包。独立功能包检查按钮沿用这个入口，切换时整体重启。旧通道继续使用各自的发布机制。

免费模式在 Loader 内固定签名清单，独立发布源模式并发核对已知源的清单、选择最高版本和修订。两者均按源顺序取以 SHA-256 命名的数据。只允许 HTTPS，无凭据，禁止重定向。整包和内部源码均校验长度及 SHA-256。候选脚本在宿主文档用 UTF-8 Blob 一次载入，导出定义在私有作用域内预检。Core 接管宿主后逐包启动，等待 ready，再在一个 IndexedDB 事务中检查暂存记录和旧版本，轮转 lkg、previous 并删除 candidate。旧模块缓存只用于迁移启停设置。用户设置、脚本自身副作用及第三方 DOM 操作不在数据库事务内，初始化中途失败时需要重启旧 Core，可能发生一次短暂布局切换。

Bootstrap 固定的首跳只有 GitHub Raw、jsDelivr 和 Fastly。它在加载本地 Loader 时也会先尝试远端脚本，网络超时可能造成等待。首次安装没有缓存且三条路径都不可达时，新 Loader 无法执行。断网恢复依赖已留存的浏览器缓存、可用的 IndexedDB 和 Blob 脚本能力。内置 0.3.369 沿用 gzip 解压方案，设备不支持解压时需从固定地址下载恢复源码。

## 验证候选

在 Node 24 中运行以下命令。浏览器回放会模拟 ST 和 TT ABI 2 移动宿主，使用真实 Chromium 的脚本执行、SRI 和 IndexedDB。所有网络响应由测试提供。

```sh
npm ci
npm run build:stable-v2
npm run test:stable-v2
CHROME_BIN=/path/to/chrome node tests/stable-v2-browser.mjs
npm test
node --test tests/runtime/*/*.test.mjs
```

work/candidate-v2 为可复现的本地固定哈希构建。审核分支中的免费签名构建请使用 tests/stable-v2-browser.mjs --committed。分支的 distribution/stable 仅用于候选回放，推送分支不会更新用户。真实设备验收必须使用隔离环境和拟上线的签名构建。若要重放原始安装链，在受控 QA 网络中仅将安装器的 Loader 清单及其固定下载映射到对应候选产物，使用真实发布源提供整包。这样的回放不能计为无代理真机通过。

## 免费分发，无需自有服务器

本分支的 loader/candidates/v2.0.0 已生成免费版签名产物。原 Bootstrap 自动管理 Loader 的补丁版本，用户无需重新导入。每次发版由构建器生成一次性 Ed25519 密钥，只在内存中签署该清单，将公钥和清单摘要固定进 Loader，私钥不落盘。信任根仍是原 Bootstrap 的 HTTPS 更新链。此方案无法抵御安装器本身所信任的分发链全部失陷。保留历史验证记录用于旧整包离线启动和回滚。

1. 运行 npm run build:stable-v2，将生成的哈希命名整包提交到 distribution/stable，固定不可变提交，先不要动用户清单。
2. 在该提交执行工作流 free，或执行 node scripts/build-stable-v2.mjs --free。构建会核对 Git 中真实存在的整包，自动生成补丁版本和旧版信任记录。分支 QA 加 --candidate-mirrors，正式构建使用默认参数。每次签名生成的字节不同，验收和发布必须使用同一次输出。
3. 免费渠道按固定提交和分支提供 jsDelivr、Fastly 及 Raw 下载。清单已经随 Loader 到达，不需要另外读取浮动清单。运行 node scripts/check-stable-v2-delivery.mjs 核验已暂存清单引用的真实整包、跨域响应和校验值。
4. 通过下述 12 项门禁后，按原发布流程同时保留 free-history.json 到 loader/stable-v2/、将签名清单放进 distribution/stable、发布 Loader 及离线包。Loader 本体仍要经原 Bootstrap 升级，无法访问其全部内置源且未缓存新 Loader 时无法取得下一期签名。不要把候选目录当成酒馆助手安装包。

## 可选的独立对象存储发行

工作流 Stable Loader 2 distribution 仅允许 main 的手动 sign 和 publish 操作读取 stable-distribution 环境。PR 和默认 candidate 操作只做模拟与候选构建。正式签名需要下列配置。

| 名称 | 用途 |
| --- | --- |
| TLE_SIGNING_KEY | 环境 Secret，Ed25519 PKCS#8 PEM 私钥，长期保管，禁止提交或写入日志 |
| TLE_PUBLIC_KEY | 独立确认的 32 字节公钥，64 位小写十六进制 |
| TLE_INITIAL_ORIGINS | 固定到 Loader 的初始 HTTPS 目录 JSON 数组，包含经过实测的独立镜像及备用源。首次发行后保持不变 |
| TLE_RELEASE_ORIGINS | 清单内的 HTTPS 目录数组，首项优先。迁移域名时保留旧源并同步新清单，直至旧用户迁移完成 |
| TLE_ORIGIN | 上传后回读的公开 HTTPS 目录，以斜杠结尾，需在上述签名清单中 |
| TLE_BUCKET、TLE_S3_ENDPOINT、TLE_DISTRIBUTION_REGION | S3 兼容存储的专用目录 s3://bucket/path/、HTTPS 服务端点和区域 |
| TLE_DISTRIBUTION_ACCESS_KEY、TLE_DISTRIBUTION_SECRET_KEY | 仅允许读写该发行目录的环境 Secrets |

1. 先用 sign 构建，核对 checksums.json 和签名公钥。Loader 必须小于 512 KiB。Loader 本身变更时推进其版本，不得重签覆盖旧版。独立发布源要支持公开 GET、跨域星号、正确的 JSON 和 UTF-8、无登录无跳转。不能假定任一免费镜像在目标网络可用。
2. 使用签名构建完成 12 项验收，将带有真实报告引用的记录放在 validation/stable-v2.json。字段 bundle 和 loader 分别为两份 SHA-256，checks 为 scripts/publish-stable-v2.mjs 中 checks 列表对应的对象。每项需要 pass 为 true 及 report，前五项另需 device、realDevice 为 true 及 proxy 为 false。脚本只校验记录和产物绑定，维护者仍需核实报告。
3. publish 重建并校验相同产物，在配置的对象存储先上传不可变文件，公开回读并核对跨域及内容后才更新 latest.json。每个备用源需同步这两个文件，保留历史哈希文件。GitHub 和 jsDelivr 备用路径需同步签名输出至 main/distribution/stable，不能使用候选清单。
4. 首次切换或升级 Loader 时，在正式发布流程中将签名构建对应的 Loader 放入 loader/runtime/v版本号，取得真实不可变提交，再按 RELEASING.md 更新 Loader 清单、发布计划和回放验证。现有旧版正式回放仍针对分包链，切换清单前须纳入新版真实远端回放。不要修改 Bootstrap、根 latest.json 或 Test 通道。

两种渠道都还没有完成真实设备无代理验收，当前没有启用生产发布。

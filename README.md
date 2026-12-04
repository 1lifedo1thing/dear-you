# Dear You · 冬日来信

给想一起过圣诞的人，做一份属于你们的冬日来信。

把可以编辑的纸雕贺卡和粒子圣诞树放进同一个网页：写下祝福，调整树的颜色、光带和树顶，选择落雪或光点，再把这份心意保存下来。

A customizable Christmas card and WebGL particle tree, made to keep and share.

![银蓝落雪场景](docs/images/cover.png)

[在线体验（B站 Toy）](https://www.bilibili.com/toy/ODVlZ13grtV5rQkb/index.html) · [展示视频](https://www.bilibili.com/video/BV11JkyzxE23/) · [许可说明](THIRD_PARTY_NOTICES.txt)

## 可以做什么

- **写一张贺卡**：四套纸雕封面，编辑收件人、标题、正文、落款和日期。卡面保留纸张层次、细节光照和窗口里的动态落雪。
- **装饰一棵树**：同一松枝树形，调整大小、树体颜色、光点、螺旋光带，以及星星、爱心或留空的树顶。
- **调出喜欢的氛围**：银蓝落雪、粉金光点两套预设；空中与地面的雪或粒子、背景、薄雾、速度和风向都能继续修改。
- **挂上照片**：最多六张照片，可以配小字、排序和移除。
- **保存与赠送**：导出赠送版 HTML、可编辑 HTML、图片和树的样式参数；赠送文件内嵌代码、字体与图像。
- **安静看一会儿**：音乐、暂停、重播与清屏；手机轻点屏幕、电脑按 Esc 可退出清屏。

赠送流程从火漆信封开始：拆封、取出贺卡、展开阅读，再由合上的贺卡化成光点，接到圣诞树从零展开的动画。

## 本地运行

需要 Node.js 22 或更高版本。首次安装依赖需要联网，素材和字体已包含在源码中。

~~~sh
npm ci
npm run build
npm start
~~~

打开 http://127.0.0.1:8789 。也可以直接用浏览器打开构建生成的文件：

| 文件 | 用途 |
| --- | --- |
| build/冬日来信.html | 完整离线编辑器，可继续编辑并导出赠送版 |
| build/圣诞树-独立版.html | 独立圣诞树编辑器 |
| build/发布资料/B站兼容检查.html | B站容器能力诊断页 |
| index.html | 与完整编辑器一致的本地网页入口 |

离线编辑和赠送阅读不要求 B站登录。音乐默认开启；如果浏览器限制自动播放，会在首次点击后开始。

## 保存说明

**HTML 文件请在电脑浏览器保存。** 手机点击 HTML 保存会显示电脑操作提示；保存图片不受这个限制。

手机 B站环境使用官方相册接口，在收到成功回调后才显示保存成功。浏览器下载行为、相册权限及旧版 App 的原生互动栏表现取决于各自环境。网页不会生成或替代 B站原生的评论、收藏、点赞栏。

照片与信件在当前浏览器中编辑，导出后内嵌到赠送文件。浏览器草稿不等于永久备份，想长期保留请下载文件。

## B站 Toy 打包

需要 Python 3。先构建，再执行：

~~~sh
python tools/package-toy.py
~~~

生成 build/冬日来信_B站Toy上传包.zip。入口 index.html 位于 ZIP 根目录，脚本与样式拆分到 assets/；打包器检查入口小于 1 MB、ZIP 小于 50 MB，并校验压缩包完整性，不删除素材或降低素材质量。

当前 toy-config.json 保留本项目的 B站视频与作者配置，控制登录及关注、点赞、投币、收藏核验。发布你自己的 Toy 前，请修改这些配置；enabled 设为 false 可关闭入口核验。此设置只用于平台包，不会加入独立赠送文件。

B站相册、账号和容器能力需要宿主支持与联网；普通离线阅读不依赖这些接口。

## 源码结构

| 位置 | 内容 |
| --- | --- |
| template.html、style.css、app.js | 编辑界面与状态连接 |
| core.js、scene.js、tree-gl.js | 编辑参数、场景与树渲染连接 |
| gift-flow.js、gift-bridge.js、envelope-host.js | 拆信、贺卡与树生成之间的流程 |
| file-save.js、viewport.js、support-gate.js | 导出、可见视口与 B站能力接入 |
| third_party/ | 上游代码、原始树文件、贺卡素材、Three.js 与字体 |
| research/ | 构建必需的树提取脚本和适配代码 |
| presets/ | 默认展示参数 |
| tools/ | 平台打包工具 |
| qa/ | 手机贺卡与容器兼容性检查脚本 |

## 检查

~~~sh
npm run check:mobile
npm run check:compatibility
~~~

检查脚本会启动独立的无头 Chrome/Chromium。默认寻找常见安装位置，也可以通过 CHROME_PATH 指定可执行文件。手机布局和平台能力模拟不等于所有 B站版本或真机都通过验收。

检查前先完成构建；容器兼容性检查还需要先运行 Toy 打包，以生成 dist/compat.html。

## 许可

许可条款与相关声明见 [LICENSE](LICENSE) 和 [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt)。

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

在自己的电脑上运行上述命令后，保持 npm start 运行，再用同一台电脑的浏览器访问：

~~~text
http://127.0.0.1:8789
~~~

这是本地预览地址，仅在本机服务运行时可用。直接在线使用请点击上方「在线体验」。

也可以直接用浏览器打开构建生成的文件：

| 文件 | 用途 |
| --- | --- |
| build/冬日来信.html | 完整离线编辑器，可继续编辑并导出赠送版 |
| build/圣诞树-独立版.html | 独立圣诞树编辑器 |
| index.html | 与完整编辑器一致的本地网页入口 |

构建后的编辑器与赠送文件可离线使用。音乐默认开启；如果浏览器限制自动播放，会在首次点击后开始。

## 保存说明

**HTML 文件请在电脑浏览器保存。** 手机点击 HTML 保存会显示电脑操作提示；保存图片不受这个限制。

图片的保存方式受浏览器及相册权限影响，请以实际保存结果为准。

照片与信件在当前浏览器中编辑，导出后内嵌到赠送文件。浏览器草稿不等于永久备份，想长期保留请下载文件。

## 源码结构

| 位置 | 内容 |
| --- | --- |
| template.html、style.css、app.js | 编辑界面与状态连接 |
| core.js、scene.js、tree-gl.js | 编辑参数、场景与树渲染连接 |
| gift-flow.js、gift-bridge.js、envelope-host.js | 拆信、贺卡与树生成之间的流程 |
| file-save.js、viewport.js | 文件导出与可见视口适配 |
| third_party/ | 上游代码、原始树文件、贺卡素材、Three.js 与字体 |
| research/ | 构建必需的树提取脚本和适配代码 |
| presets/ | 默认展示参数 |
| qa/ | 浏览器检查脚本 |

## 检查

~~~sh
npm run check:mobile
~~~

检查脚本会启动独立的无头 Chrome/Chromium。默认寻找常见安装位置，也可以通过 CHROME_PATH 指定可执行文件。布局模拟不能代替所有手机与浏览器的实际验收。

检查前先运行 npm run build。

## 许可

许可条款与相关声明见 [LICENSE](LICENSE) 和 [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt)。

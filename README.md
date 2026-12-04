# Dear You · 冬日来信

给想一起过圣诞的人，做一份属于你们的冬日来信。

把可以编辑的纸雕贺卡和粒子圣诞树放进同一个网页：写下祝福，调整树的颜色、光带和树顶，选择落雪或光点，再把这份心意保存下来。

A customizable Christmas card and WebGL particle tree, made to keep and share.

![银蓝落雪场景](docs/images/cover.png)

[在线体验（B站 Toy）](https://www.bilibili.com/toy/ODVlZ13grtV5rQkb/index.html)

## 可以做什么

- **写一张贺卡**：四套纸雕封面，编辑收件人、标题、正文、落款和日期。
- **装饰一棵树**：调整大小、颜色、光点、螺旋光带，以及星星、爱心或留空的树顶。
- **调整场景**：银蓝落雪、粉金光点两套预设；空中与地面效果、背景、薄雾、速度和风向均可修改。
- **挂上照片**：最多六张照片，可以配小字、排序和移除。
- **保存与赠送**：在电脑或手机浏览器中导出赠送版 HTML、可编辑 HTML、PNG 和样式参数。
- **沉浸欣赏**：音乐、暂停、重播与清屏；手机轻点屏幕、电脑按 Esc 可退出清屏。

赠送流程从火漆信封开始：拆封、取出贺卡、展开阅读，再由合上的贺卡化成光点，接到圣诞树从零展开的动画。

## 下载后部署

这是一个纯静态网站，部署后使用电脑或手机浏览器访问你的网站地址即可，无需账号、后端或数据库。

**直接部署**：[下载网页部署包](https://github.com/SteinaGate/dear-you/raw/refs/heads/main/downloads/DearYou-website.zip)，解压后将里面的 index.html、tree.html 和许可文件上传到静态网站空间。index.html 是完整编辑器入口，tree.html 是独立圣诞树编辑器；可以放在网站根目录或子目录中。

**从源码构建**：下载或克隆源码，在项目目录中运行以下命令。构建需要 Node.js 22 或更高版本，首次安装依赖需要联网。

~~~sh
npm ci
npm run build
~~~

把生成的 dist/ 目录里的文件部署到静态网站空间即可。生产环境只需这些静态文件，不需要运行 Node.js。

需要生成同样的部署压缩包时，运行：

~~~sh
npm run package:web
~~~

输出为 release/DearYou-website.zip，并同步更新 downloads/ 中的部署包。

## 本地预览

先完成构建，再运行：

~~~sh
npm start
~~~

保持服务运行，在同一台电脑的浏览器访问：

~~~text
http://127.0.0.1:8789
~~~

这是指向当前设备的本地地址。手机访问已部署的网站时，请使用部署后的网站域名。

也可用浏览器直接打开 build/冬日来信.html 或 build/圣诞树-独立版.html，查看离线版本。

## 保存与隐私

编辑器、赠送文件内嵌代码、字体与图像，普通使用不需要外部接口。照片和信件在当前浏览器中编辑，导出后写入所保存的文件，不会上传到服务器。

HTML、PNG 和样式参数使用浏览器下载。手机浏览器可能直接下载，也可能打开文件预览，按浏览器提供的保存选项操作即可。浏览器草稿不等于永久备份，想长期保留请导出文件。

音乐默认开启；如果浏览器限制自动播放，会在首次点击后开始。

## 源码与检查

界面位于 template.html、style.css、app.js；渲染与赠送流程分别在场景、贺卡和转场模块中。third_party/ 保留素材、字体与相关源文件，research/ 保留构建必需的提取与适配脚本，presets/ 为默认展示参数。

先构建，再运行：

~~~sh
npm run check:mobile
npm run check:web
~~~

检查会启动独立的无头 Chrome/Chromium；可通过 CHROME_PATH 指定浏览器路径。自动检查覆盖手机布局、赠送流程、静态部署和文件导出，不能代替所有真机浏览器的实际验收。

## 许可

许可条款与相关声明见 [LICENSE](LICENSE) 和 [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt)。

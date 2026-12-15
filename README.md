# Starlit Noël

把这一年挂上树，再放映一遍。选好照片，转一转你的 3D 圣诞树。双击天空放烟花，点三次树顶的星星，最后留下一张属于自己的明信片。

[打开网页体验](https://2568473912-creator.github.io/starlit-noel/) · [下载单文件离线版](https://github.com/2568473912-creator/starlit-noel/releases/latest/download/starlit-noel-offline.html) · [版本与源码](https://github.com/2568473912-creator/starlit-noel/releases/latest)

<p align="center">
  <img src="preview/starry-night.jpg" width="43%" alt="星夜雪山和挂着九张样片的圣诞树">
  <img src="preview/sunset.jpg" width="43%" alt="落日雪山、圣诞树与橘猫单张合影">
</p>

以上两张图由页面的明信片功能直接导出，使用 AI 生成的冬日样片。

## 手机上怎么玩

1. 右上角点「相册 → 选我的照片」。首次选图会换掉全部样片，之后可以追加，最多 36 张。建议先从 6 到 12 张开始。
2. 左右拖动树身，单击照片放大，左右划动翻页。「星河」能把所有照片同时展开，「聚合」恢复全树。停留几秒后按钮会隐去，轻点空白处即可唤回。
3. 点左上角预览不同的光线，或保持自动。按北京时间，05:30 晨曦、08:00 晴雪、16:30 落日、18:30 蓝调、20:00 星夜。手动预览只在当前页面生效。
4. 点「明信片」选整棵树或单张合影，再保存图片。每张明信片为 1200 × 1600 JPEG。个别浏览器需要长按图片保存。

照片仅在当前页面处理，刷新会恢复示例。**转发网页地址不会带上你选的照片**。想让朋友看到成品，请分享保存好的明信片。分享前留意整棵树的明信片会放入所有选中的照片。

## 还有这些玩法

- 点树顶星星收祝福，双击听铃声，再点一下亮起爱心。双击天空放烟花。右上角「？」可单独开关音效、重播开场或点亮极光。
- 「回忆放映」会伴随本机合成的《平安夜》轮播照片。只想听音乐可点音符。北京时间 12 月 25 日另有极光烟花秀。
- 右侧三枚彩球可换配色。双指或滚轮缩放，拖动旋转。键盘 T 聚合、S 星河、F 看照片、方向键翻页、R 重置、H 隐藏或显示工具、Esc 收回。
- 可选相机手势。握拳聚合，张开手掌散开，左右移动手掌旋转，拇指和食指捏合看照片。摄像头只在主动启用并授权后使用，识别在浏览器内完成。普通触屏操作无需相机。
- 喜欢安静画面可以开启系统「减少动态效果」。高画质适配高像素密度屏幕，卡顿时可以试试 [中画质](https://2568473912-creator.github.io/starlit-noel/?quality=medium) 或 [低画质](https://2568473912-creator.github.io/starlit-noel/?quality=low)。

## 离线与开发

下载上方离线 HTML，保存到电脑后用新版 Chrome 或 Edge 打开。页面内含字体、样片、模型与识别库，无需安装依赖。手机的文件预览器可能不执行 JavaScript，建议用浏览器打开网页体验版。如果本地文件不允许调用相机，请用 HTTPS 网站或本机 localhost 服务。

源码需要支持 WebGL 的现代浏览器和 Node.js 22 或 24。首次安装需要联网，源码压缩包需先构建。

```sh
npm ci --ignore-scripts
npm test
npm run build
npm start
```

打开 <http://127.0.0.1:3000/>。完整离线单文件在 `dist/index.html`。也可以在构建后用 Python 3 执行 `python start.py` 启动本地预览。

使用静态托管时可把手势资源拆出，访客启用相机时才会加载。

```sh
npm run build:pages
npm run start:pages
```

将 `dist/pages/` 内的全部文件部署到任意静态网站，保留 `vision/` 目录结构。该构建与离线版的启动命令默认使用同一端口，请一次运行一个。放在子路径时使用带末尾斜杠的地址。

| 想改的部分 | 入口 |
| --- | --- |
| 分时边界、场景颜色 | `js/daylight.js` |
| 雪山、村庄、松林、景深 | `js/landscape.js`、`js/sky.js` |
| 树、装饰球、金色灯带和着色器 | `js/tree.js`、`js/branches.js` |
| 照片挂位、星河、查看器 | `js/photo-layout.js`、`js/orbit-layout.js`、`js/photos.js` |
| 手势与点按 | `js/recognize.js`、`js/gestures.js`、`js/scene-input.js` |
| 音乐、烟花、祝福与明信片 | `js/music.js`、`js/sparks.js`、`js/wish.js`、`js/postcard.js` |
| 界面与文案 | `template.html`、`style.css` |

## 隐私与反馈

应用没有云端相册、账号系统、广告或统计脚本。照片和相机画面不会由应用上传。音效偏好保存在浏览器本地。静态站点托管服务仍会接收页面和资源请求，详情见 [GitHub Pages 说明](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#about-github-pages)。

欢迎用 Issues 反馈设备型号、浏览器版本和复现步骤。请用内置样片复现，勿附真实私人照片或凭证。

## 致谢与许可

本项目基于 Pan Wang 的 [Grand Luxury Tree](https://github.com/Timo8848/gesture-Christmas_tree-3d_with_photo/tree/d5e6ebfe8409161fa7d8ba7cbac501151a5f5b61) 二次开发。保留原作者 [MIT 许可](LICENSE)。增加了分层冬景、分时光照、移动布局、挂图和星河、音乐灯光、烟花、明信片及离线打包。第三方代码、字体与模型沿用各自许可，详见 [NOTICE.md](NOTICE.md)。

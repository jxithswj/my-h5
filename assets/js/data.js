/**
 * 全站内容配置 —— 只需要改这一个文件，就能换成你自己的内容。
 *
 * 视频 src 支持两种写法：
 *   1) 站内文件：assets/video/你的视频.mp4（把 mp4 放进 assets/video/ 目录）
 *   2) 外链视频：https://.../video.mp4
 *   3) 平台嵌入：填入 embed（如 B站 iframe 的 //player.bilibili.com/player.html?bvid=...）
 *      此时可留空 src，页面会自动用 iframe 播放。
 *
 * PPT 支持三种展示方式（type）：
 *   - "pdf"    ：把 .pptx 另存为 .pdf 放进 assets/ppt/，src 填相对路径（推荐，手机电脑都能看）
 *   - "link"   ：在线 PPT 链接（腾讯文档 / 石墨 / 飞书等），src 填分享链接
 *   - "slides" ：导出为逐页图片放进 assets/ppt/，images 填图片路径数组，可左右翻页
 */
window.SITE_DATA = {
  profile: {
    name: "你的名字",
    brand: "个人作品集",
    eyebrow: "PORTFOLIO · 个人主页",
    tagline: "把故事讲清楚，把作品做扎实。",
    bio: "这里集中展示我的视频作品与演示文稿。点击即可在线观看、翻阅与下载。",
    avatar: "", // 例：assets/img/avatar.jpg，留空则显示渐变封面
    caption: "VIDEO & DECKS",
    tags: ["短片创作", "内容策划", "视觉表达"],
    aboutBio: "在这里写一段 2—4 句的自我介绍：你做什么、擅长什么、做过哪些类型的作品。",
    contact: {
      email: "you@example.com",
      github: "https://github.com/yourname",
      // 可继续添加，如 bilibili / zhihu / weibo
    }
  },

  videos: [
    {
      title: "示例视频作品 01",
      desc: "在这里写作品的简短介绍：讲了一件什么事、你在其中负责什么。",
      category: "短片",
      date: "2026.10",
      duration: "05:20",
      cover: "", // 例：assets/video/cover-01.jpg
      src: "",   // 例：assets/video/demo-01.mp4
      embed: ""  // 例：https://player.bilibili.com/player.html?bvid=BVxxxx&high_quality=1
    },
    {
      title: "示例视频作品 02",
      desc: "第二个作品简介。列表中的卡片可随意增删，顺序即展示顺序。",
      category: "记录",
      date: "2026.08",
      duration: "03:45",
      cover: "",
      src: "",
      embed: ""
    }
  ],

  decks: [
    {
      title: "示例演示文稿 01",
      desc: "项目策划 / 汇报材料简介。推荐把 PPT 另存为 PDF 上传，浏览体验最稳定。",
      type: "pdf",
      date: "2026.11",
      pages: 12,
      cover: "",
      src: "", // 例：assets/ppt/demo-01.pdf
      download: "" // 可选：单独指定下载文件地址，留空则用 src
    },
    {
      title: "示例演示文稿 02（在线文档）",
      desc: "也可以直接嵌入腾讯文档等在线 PPT 的分享链接。",
      type: "link",
      date: "2026.09",
      pages: 8,
      src: "" // 例：https://docs.qq.com/slide/xxxxxxxx
    }
    // 图片逐页模式示例：
    // {
    //   title: "示例演示文稿 03（图片翻页）",
    //   desc: "把每页 PPT 导出成图片，适合不想转 PDF 的情况。",
    //   type: "slides",
    //   date: "2026.09",
    //   pages: 3,
    //   images: ["assets/ppt/s1.png", "assets/ppt/s2.png", "assets/ppt/s3.png"]
    // }
  ]
};

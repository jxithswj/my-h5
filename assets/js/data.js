/**
 * 红声无界数字平台 · 全站内容配置
 * 由 admin.html 后台自动生成，也可直接手动编辑。
 *
 * 存储策略（参照《红色文化作品展示平台 H5 完整解决方案》）：
 *   网页 = 目录（只存文字记录）；B 站 = 片库（视频一律投 B 站，存 BV 号）；
 *   Cloudflare / 本地 = 文档柜（PDF 走相对路径 assets/ppt/，将来可换 R2 公开链接）；
 *   母版视频 = 本地硬盘 + 网盘，不上传到网页仓库。
 *
 * 字段说明（所有展示内容均为必填项）：
 *   site      平台名称、Logo、背景图、落款
 *   columns   四个固定专栏：renwu 人物 / gushi 故事 / chuanbo 传播 / yanyi 演绎
 *   items     全部内容条目，用 column 字段归属专栏
 *     cover   封面图路径（assets/img/cover/xxx.jpg，16:9、≤2MB，或 https://）
 *     intro   文字简介，100 字以内；列表页自动截取前 20 字
 *     bvid    B 站视频 BV 号（只填 BV 开头那串，如 BV1xx411c7mD；也可粘贴视频页链接，后台会自动提取）
 *     embed   可选：平台嵌入 iframe 覆盖地址（一般留空，留空则按 bvid 自动生成 B 站播放器）
 *     deck    【传播】专栏的 PPT/PDF：assets/ppt/xxx.pdf 或在线文档链接
 *     deckType【传播】专栏课件类型：pdf / link
 *     script  【演绎】专栏的故事本 PDF 路径（约 20000 字）
 *     download 可选：单独指定课件/故事本下载地址，留空则使用 deck / script
 */
window.SITE_DATA = {
  site: {
    title: "红声无界",
    fullName: "红声无界数字平台",
    logo: "assets/img/logo.png",
    background: "assets/img/monument.png",
    footer: "江西科技学院 · 声音艺术界文化传播协会"
  },

  columns: [
    { key: "renwu", name: "人物", subtitle: "以人见史 · 5 分钟人物短片", desc: "走近亲历者，用五分钟记住一张面孔。" },
    { key: "gushi", name: "故事", subtitle: "以事见史 · 10 分钟纪录短片", desc: "重回历史现场，把一段往事讲完整。" },
    { key: "chuanbo", name: "传播", subtitle: "教学课程 · 视频与课件", desc: "课程视频配合课件，让红色故事走进课堂。" },
    { key: "yanyi", name: "演绎", subtitle: "演绎故事本 · PDF 全文", desc: "可供排演的故事本，点击阅读完整文本。" }
  ],

  items: [
    {
      id: "rw-01",
      column: "renwu",
      title: "示例人物 01 · 一位讲述者",
      cover: "",
      intro: "在这里填写 100 字以内的文字简介，介绍本期人物是谁、为什么值得被记住。列表页会自动截取前 20 个字显示。",
      bvid: "",
      embed: "",
      duration: "05:00",
      date: "2026.10"
    },
    {
      id: "rw-02",
      column: "renwu",
      title: "示例人物 02 · 一件旧物",
      cover: "",
      intro: "第二期人物简介。视频投稿至 B 站后在后台填 BV 号，网页即可嵌入播放；封面放 assets/img/cover/。",
      bvid: "",
      embed: "",
      duration: "05:00",
      date: "2026.09"
    },
    {
      id: "gs-01",
      column: "gushi",
      title: "示例故事 01 · 那段路",
      cover: "",
      intro: "约 10 分钟的纪录短片简介，100 字以内。讲述一段完整的历史往事与它今天的意义。",
      bvid: "",
      embed: "",
      duration: "10:00",
      date: "2026.10"
    },
    {
      id: "gs-02",
      column: "gushi",
      title: "示例故事 02 · 一封信",
      cover: "",
      intro: "第二期故事简介。瀑布流列表按发布时间排列，点封面或标题进入内容页。",
      bvid: "",
      embed: "",
      duration: "10:00",
      date: "2026.08"
    },
    {
      id: "cb-01",
      column: "chuanbo",
      title: "示例课程 01 · 如何讲好红色故事",
      cover: "",
      intro: "约 10 分钟教学视频，配套 PPT 或 PDF 课件，适合社团培训与课堂分享使用。",
      bvid: "",
      embed: "",
      duration: "10:00",
      deckType: "pdf",
      deck: "",
      deckDownload: "",
      date: "2026.11"
    },
    {
      id: "cb-02",
      column: "chuanbo",
      title: "示例课程 02 · 镜头里的历史",
      cover: "",
      intro: "第二期课程简介。视频与课件均支持下载，游客也可观看与分享。",
      bvid: "",
      embed: "",
      duration: "10:00",
      deckType: "pdf",
      deck: "",
      deckDownload: "",
      date: "2026.09"
    },
    {
      id: "yy-01",
      column: "yanyi",
      title: "示例故事本 01 · 灯光下的约定",
      cover: "",
      intro: "可供排演的演绎故事本，约 20000 字 PDF 格式。点击进入详情页阅读全文，仅支持故事本下载。",
      script: "",
      date: "2026.10"
    },
    {
      id: "yy-02",
      column: "yanyi",
      title: "示例故事本 02 · 归队",
      cover: "",
      intro: "第二部演绎故事本简介。演绎专栏不提供微信转发，可评论、回复与删除评论。",
      script: "",
      date: "2026.07"
    }
  ]
};

/**
 * 红声无界数字平台 · 全站内容配置
 * 由 admin.html 后台自动生成，也可直接手动编辑。
 *
 * 存储策略：
 *   视频 → 只填 B 站 BV 号或视频链接（后台自动提取 BV 号），站内 iframe 嵌入播放，
 *          不上传视频文件，不跳转 B 站；播放器自带进度拖动、暂停/开始与全屏。
 *   图片 → assets/img/cover/、assets/img/（后台可直接选本地文件上传）
 *   PDF  → assets/ppt/（同上；也可换 R2 外链）
 *   评论 → Cloudflare D1 数据库，通过 /api/comments 读写（未绑定时降级本机缓存）
 *
 * 字段说明：
 *   site      平台名称、Logo、背景图、落款
 *   columns   四个固定专栏：renwu 人物 / gushi 故事 / chuanbo 传播 / yanyi 演绎
 *   items     全部内容条目，用 column 字段归属专栏（初始为空，由后台点「+」新增）
 *     cover   封面图路径（assets/img/cover/xxx.jpg，16:9 ≤2MB，或 https://）
 *     intro   文字简介，100 字以内；列表页自动截取前 20 字
 *     bvid    B 站稿件 BV 号或视频页链接（必填；站内嵌入播放，不跳外站）
 *     duration 时长（如 05:00 / 10:00）
 *     deck    【传播】专栏的 PPT/PDF 路径或在线文档链接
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

  items: []
};

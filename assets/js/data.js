/**
 * 红声无界数字平台 · 全站内容配置（由 admin.html 后台生成）
 * 视频：只填 B 站 BV 号或视频链接（后台自动提取 BV 号），站内 iframe 播放
 * 图片：assets/img/cover/、assets/img/（后台可直接上传）；课件/故事本 PDF：assets/ppt/
 * 评论：Cloudflare D1 数据库，通过 /api/comments 读写
 * 封面 cover：16:9、≤2MB；简介 intro：100 字以内
 * 课件 deck：传播专栏的 PDF 路径或在线文档链接；故事本 script：演绎专栏 PDF 路径
 */
window.SITE_DATA = {
  "site": {
    "title": "红声无界",
    "fullName": "红声无界数字平台",
    "logo": "assets/img/logo.png",
    "background": "assets/img/monument.png",
    "footer": "江西科技学院 · 声音艺术界文化传播协会"
  },
  "columns": [
    {
      "key": "renwu",
      "name": "人物",
      "subtitle": "以人见史 · 5 分钟人物短片",
      "desc": "走近亲历者，用五分钟记住一张面孔。"
    },
    {
      "key": "gushi",
      "name": "故事",
      "subtitle": "以事见史 · 10 分钟纪录短片",
      "desc": "重回历史现场，把一段往事讲完整。"
    },
    {
      "key": "chuanbo",
      "name": "传播",
      "subtitle": "教学课程 · 视频与课件",
      "desc": "课程视频配合课件，让红色故事走进课堂。"
    },
    {
      "key": "yanyi",
      "name": "演绎",
      "subtitle": "演绎故事本 · PDF 全文",
      "desc": "可供排演的故事本，点击阅读完整文本。"
    }
  ],
  "items": [
    {
      "id": "rw-01",
      "column": "renwu",
      "title": "抢救活历史，立心英雄城——走访抗美援朝老兵潘玉良纪实",
      "cover": "assets/img/cover/rw-01-my78db63.png",
      "intro": "在这里填写 100 字以内的文字简介，介绍本期人物是谁、为什么值得被记住。列表页会自动截取前 20 个字显示。",
      "bvid": "BV1gc2JzTEPE",
      "embed": "",
      "duration": "05:00",
      "date": "2026.12"
    },
    {
      "id": "gs-my7a7mka",
      "column": "gushi",
      "title": "冰雪里的战旗——长津湖战役小潘的故事",
      "cover": "assets/img/cover/gs-my7a7mka-my7a98l5.png",
      "intro": "冰雪里的战旗——长津湖战役小潘的故事。本项目由江西科技学院红声无界社团出品。",
      "date": "2026-12",
      "bvid": "BV1gf2EzBEhU",
      "duration": "10:00"
    }
  ]
};

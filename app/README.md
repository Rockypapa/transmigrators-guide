# app/

《穿越者指南》的 Web 前端与 Capacitor 工程。**项目说明、功能、内容管线、打包方式请见根目录 [`../README.md`](../README.md)。**

## 常用命令

```bash
npm install
npm run dev            # 开发服务器 http://localhost:5173
npm run build          # tsc -b && vite build → dist/
npm run preview        # 预览生产构建
npm run content:build  # 重建内容种子（等价于 node ../tools/build-content.mjs）
npm run lint           # oxlint
```

## 本目录要点

- `src/data/seed.json` 是内容管线的**生成产物**，不要手工编辑；改 `../content/` 后跑 `npm run content:build`。
- `capacitor.config.ts` 定义原生壳参数（`appId: cn.transmigrator.guide`、`webDir: dist`）。
- `android/` 与 `ios/` 原生工程尚未初始化，首次打包执行 `npx cap add android|ios`。

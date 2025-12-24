# 分布式光伏故障诊断系统

本仓库包含 Django 后端与 React + Vite 前端，利用巴法云（Bemfa）轻量级 MQTT 特性，实现“端云直连 + 后端旁路监听”的分布式光伏故障诊断。

## 架构概览
- **设备端 STM32**：TCP 连接 `bemfa.com:9501`，发布 `PV001/set`，订阅 `PV001`。
- **前端**：浏览器通过 WSS 连接 `wss://bemfa.com:9504/wss`，订阅 `PV001`，向 `PV001/set` 发送指令。
- **后端**：Django 旁路监听同一 Topic，持久化故障与 IV 曲线数据，提供查询 API。

## 目录
```
backend/   # Django + DRF + paho-mqtt
frontend/  # React + Vite + TS + Ant Design + ECharts
```

## 后端快速开始
1) 进入 `backend/`，创建虚拟环境并安装依赖：
```bash
pip install -r requirements.txt
```
2) 初始化数据库：
```bash
python manage.py migrate
```
3) 运行 MQTT 监听（需先设置环境变量 `BEMFA_UID` 与 `BEMFA_TOPIC`，默认 `PV001`）：
```bash
BEMFA_UID=你的uid python -m monitor.mqtt_worker
```
4) 启动 API：
```bash
python manage.py runserver 0.0.0.0:8000
```
5) REST 接口：
- `/api/health` 健康检查
- `/api/history` 最近 10 条故障记录
- `/api/curve` 最近一次 IV 曲线

## 前端快速开始
1) 进入 `frontend/`，复制环境变量模板：
```bash
cp .env.example .env
```
填入：
```
VITE_BEMFA_UID=你的巴法云UID
VITE_BEMFA_TOPIC=PV001
```
2) 安装依赖并启动：
```bash
npm install
npm run dev -- --host
```
3) 默认端口 `5173`。前端通过 `mqtt` 库直连巴法云 `9504` 端口，使用 UID 作为 Client ID。

## 数据格式（与STM32保持一致）
- **状态包** `{"msg":"status","v":12.5,"i":0.45,"p":5.62,"t":42.1,"err":0}`
- **IV曲线** `{"msg":"curve","data":[{"v":0,"i":0.5}, ...]}`
- **指令** `{"msg":"cmd","act":"scan" | "reset"}`

## 关键实现文件
- 后端模型与API：`backend/monitor/models.py`, `backend/monitor/views.py`
- MQTT旁路监听：`backend/monitor/mqtt_worker.py`
- 前端仪表盘：`frontend/src/components/Dashboard.tsx`

## 调试建议
1. 先用巴法云控制台或 MQTT 调试助手模拟设备，向 `PV001/set` 推送数据，看网页曲线更新。
2. STM32 接入前，确认后端能收到并写入 `db.sqlite3`。
3. 生产环境建议通过后端签发临时 Token 避免在前端暴露 UID。当前课设默认简化。

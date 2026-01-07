#!/usr/bin/env bash
# 一键启动前端、Django API 以及巴法云 MQTT 监听。
# 环境要求：已安装依赖，已配置 .env（前端）和 BEMFA_UID/BEMFA_TOPIC（后端）。

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"

# 可通过环境变量覆盖默认命令（也可自动探测虚拟环境）
if [[ -n "${PY_BIN:-}" ]]; then
  :
elif [[ -n "${VIRTUAL_ENV:-}" ]] && [[ -x "$VIRTUAL_ENV/bin/python" ]]; then
  PY_BIN="$VIRTUAL_ENV/bin/python"
elif [[ -x "$BACKEND_DIR/.venv/bin/python" ]]; then
  PY_BIN="$BACKEND_DIR/.venv/bin/python"
elif [[ -x "$BACKEND_DIR/venv/bin/python" ]]; then
  PY_BIN="$BACKEND_DIR/venv/bin/python"
elif [[ -x "$ROOT_DIR/.venv/bin/python" ]]; then
  PY_BIN="$ROOT_DIR/.venv/bin/python"
elif [[ -x "$ROOT_DIR/venv/bin/python" ]]; then
  PY_BIN="$ROOT_DIR/venv/bin/python"
elif command -v python3 >/dev/null 2>&1; then
  PY_BIN="$(command -v python3)"
elif command -v python >/dev/null 2>&1; then
  PY_BIN="$(command -v python)"
else
  echo "未找到 Python，可先激活虚拟环境后再运行（例如 source .venv/bin/activate）。" >&2
  exit 1
fi

if [[ -n "${NPM_BIN:-}" ]]; then
  :
elif command -v npm >/dev/null 2>&1; then
  NPM_BIN="$(command -v npm)"
else
  echo "未找到 npm，请先安装 Node.js/npm。" >&2
  exit 1
fi

# 如果外部未提供，则尝试从 frontend/.env 读取
ENV_FILE="$ROOT_DIR/frontend/.env"
if [[ -z "${BEMFA_UID:-}" ]] && [[ -f "$ENV_FILE" ]]; then
  # shellcheck disable=SC2046
  eval $(grep -E '^(VITE_BEMFA_UID|VITE_BEMFA_TOPIC)=' "$ENV_FILE" | sed 's/^VITE_//')
fi

BEMFA_UID="${BEMFA_UID:-${BEMFA_UID:-}}"
BEMFA_TOPIC="${BEMFA_TOPIC:-${BEMFA_TOPIC:-PV001}}"

if [[ -z "$BEMFA_UID" ]]; then
  echo "请先导出环境变量 BEMFA_UID（巴法云 UID 即私钥），脚本已退出。" >&2
  exit 1
fi

mkdir -p "$ROOT_DIR/logs"
echo "使用 Python: $PY_BIN"

stop_all() {
  echo ""
  echo "捕获到退出信号，正在停止所有子进程..."
  for pid in "${PIDS[@]:-}"; do
    if kill -0 "$pid" 2>/dev/null; then
      kill "$pid" 2>/dev/null || true
    fi
  done
}

PIDS=()
trap stop_all INT TERM

AUTO_MIGRATE="${AUTO_MIGRATE:-1}"
if [[ "$AUTO_MIGRATE" == "1" ]]; then
  echo "[0/3] 检查依赖并执行数据库迁移..."
  # 检查 Django 是否已安装
  if ! "$PY_BIN" -c "import django" >/dev/null 2>&1; then
    echo "错误: 未在 Python 环境 ($PY_BIN) 中找到 Django。" >&2
    echo "请先安装依赖，例如: source venv/bin/activate && pip install -r backend/requirements.txt" >&2
    exit 1
  fi

  (
    cd "$BACKEND_DIR"
    exec "$PY_BIN" manage.py migrate --noinput
  ) >"$ROOT_DIR/logs/migrate.log" 2>&1 || {
    echo "迁移失败，请查看日志：$ROOT_DIR/logs/migrate.log" >&2
    exit 1
  }
fi

echo "[1/3] 启动 Django API (http://127.0.0.1:8000)..."
(
  cd "$BACKEND_DIR"
  exec "$PY_BIN" manage.py runserver 0.0.0.0:8000
) >"$ROOT_DIR/logs/django.log" 2>&1 &
PIDS+=("$!")

echo "[2/3] 启动 MQTT 监听 (TCP 9501 -> DB)..."
(
  cd "$BACKEND_DIR"
  BEMFA_UID="$BEMFA_UID" BEMFA_TOPIC="$BEMFA_TOPIC" exec "$PY_BIN" -m monitor.mqtt_worker
) >"$ROOT_DIR/logs/mqtt_worker.log" 2>&1 &
PIDS+=("$!")

# 检查前端依赖是否已安装
if [[ ! -d "$FRONTEND_DIR/node_modules" ]]; then
  echo "错误: 未在前端目录中找到 node_modules。" >&2
  echo "请先安装前端依赖，例如: cd frontend && npm install" >&2
  exit 1
fi

# 在 WSL 环境下，使用 0.0.0.0 绑定便于 Windows 浏览器访问；
# 端口默认用 51731（部分环境对 5173 绑定会报 EPERM）
DEV_HOST="${DEV_HOST:-0.0.0.0}"
DEV_PORT="${DEV_PORT:-51731}"
echo "[3/3] 启动前端 Vite 开发服务器 (http://localhost:${DEV_PORT})..."
(
  cd "$FRONTEND_DIR"
  exec "$NPM_BIN" run dev -- --host "$DEV_HOST" --port "$DEV_PORT"
) >"$ROOT_DIR/logs/frontend.log" 2>&1 &
PIDS+=("$!")

echo "全部进程已启动，日志文件位于 $ROOT_DIR/logs"
echo "按 Ctrl+C 统一退出。"
if grep -qi microsoft /proc/version 2>/dev/null; then
  WSL_IP="$(hostname -I 2>/dev/null | awk '{print $1}')"
  if [[ -n "${WSL_IP:-}" ]]; then
    echo "WSL 访问地址："
    echo "- Windows 浏览器: http://${WSL_IP}:${DEV_PORT}/"
    echo "- WSL 内部: http://localhost:${DEV_PORT}/"
  fi
fi

wait "${PIDS[@]}"

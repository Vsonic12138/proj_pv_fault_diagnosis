"""
独立运行的MQTT监听脚本，用于从巴法云(TCP 9501)获取数据并写入数据库。
"""
import json
import os
import sys
import time

import django
import paho.mqtt.client as mqtt

# 初始化Django环境
BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
sys.path.append(BASE_DIR)
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "myproject.settings")
django.setup()

from monitor.models import DeviceStatus, IVCurveRecord  # noqa: E402

# ---- 巴法云配置 ----
BEMFA_HOST = "bemfa.com"
BEMFA_PORT = 9501  # TCP
CLIENT_ID = os.getenv("BEMFA_UID", "please-set-uid")
TOPIC = os.getenv("BEMFA_TOPIC", "PV001")


def on_connect(client: mqtt.Client, userdata, flags, rc):
    print(f"Connected with result code {rc}")
    client.subscribe(TOPIC)


def on_message(client: mqtt.Client, userdata, msg):
    try:
        payload = json.loads(msg.payload.decode())
        if payload.get("msg") == "status":
            if payload.get("err", 0) != 0:
                DeviceStatus.objects.create(
                    voltage=payload["v"],
                    current=payload["i"],
                    temperature=payload["t"],
                    error_code=payload["err"],
                )
        elif payload.get("msg") == "curve":
            IVCurveRecord.objects.create(curve_data=payload["data"])
            print("IV Curve Saved")
    except Exception as exc:
        print(f"Error processing message: {exc}")


def run():
    client = mqtt.Client(client_id=CLIENT_ID)
    client.on_connect = on_connect
    client.on_message = on_message
    client.connect(BEMFA_HOST, BEMFA_PORT, 60)
    print("MQTT worker started")
    try:
        client.loop_forever()
    except KeyboardInterrupt:
        print("MQTT worker stopped")
    finally:
        client.disconnect()


if __name__ == "__main__":
    while CLIENT_ID == "please-set-uid":
        print("请设置环境变量 BEMFA_UID 后再运行。")
        time.sleep(2)
    run()

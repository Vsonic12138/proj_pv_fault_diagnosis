import React, { useEffect, useMemo, useState } from "react";
import mqtt, { MqttClient } from "mqtt";
import ReactECharts from "echarts-for-react";
import {
  Card,
  Statistic,
  Button,
  message,
  Tag,
  Typography,
  Space,
  List,
} from "antd";

const { Paragraph } = Typography;

// 巴法云配置
const MQTT_URL = "wss://bemfa.com:9504/wss";
const TOPIC = import.meta.env.VITE_BEMFA_TOPIC || "PV001";
const CLIENT_ID = import.meta.env.VITE_BEMFA_UID || "please-set-uid";

type StatusPayload = {
  msg: "status";
  v: number;
  i: number;
  p: number;
  t: number;
  err: number;
};

type CurvePayload = {
  msg: "curve";
  data: { v: number; i: number }[];
};

type LogItem = { ts: string; text: string };

const Dashboard: React.FC = () => {
  const [status, setStatus] = useState<StatusPayload>({
    msg: "status",
    v: 0,
    i: 0,
    p: 0,
    t: 0,
    err: 0,
  });
  const [curveData, setCurveData] = useState<[number, number][]>([]);
  const [client, setClient] = useState<MqttClient | null>(null);
  const [logs, setLogs] = useState<LogItem[]>([]);

  const appendLog = (text: string) => {
    setLogs((prev) => [
      { ts: new Date().toLocaleTimeString(), text },
      ...prev.slice(0, 30),
    ]);
  };

  useEffect(() => {
    const mqttClient = mqtt.connect(MQTT_URL, {
      clientId: CLIENT_ID,
      keepalive: 60,
    });

    mqttClient.on("connect", () => {
      appendLog("已连接巴法云 (WSS 9504)");
      mqttClient.subscribe(TOPIC);
    });

    mqttClient.on("message", (_topic, payload) => {
      const data = JSON.parse(payload.toString()) as
        | StatusPayload
        | CurvePayload;

      if (data.msg === "status") {
        setStatus(data);
        appendLog(`状态更新: V=${data.v} I=${data.i} T=${data.t} err=${data.err}`);
        if (data.err !== 0) {
          message.warning(`检测到故障，代码: ${data.err}`);
        }
      } else if (data.msg === "curve") {
        const formatted = data.data
          .map((item) => [item.v, item.i] as [number, number])
          .sort((a, b) => a[0] - b[0]);
        setCurveData(formatted);
        appendLog("IV曲线已更新");
        message.success("IV曲线更新完毕");
      }
    });

    mqttClient.on("error", (err) => appendLog(`连接错误: ${err.message}`));
    mqttClient.on("reconnect", () => appendLog("尝试重连..."));

    setClient(mqttClient);

    return () => {
      mqttClient.end();
    };
  }, []);

  const handleScan = () => {
    if (!client) return;
    const cmd = JSON.stringify({ msg: "cmd", act: "scan" });
    client.publish(`${TOPIC}/set`, cmd);
    appendLog("已发送扫描指令");
    message.info("指令已发送，等待设备扫描");
  };

  const handleReset = () => {
    if (!client) return;
    const cmd = JSON.stringify({ msg: "cmd", act: "reset" });
    client.publish(`${TOPIC}/set`, cmd);
    appendLog("已发送复位指令");
    message.success("复位指令已发送");
  };

  const chartOption = useMemo(
    () => ({
      title: { text: "实时 I-V 曲线" },
      tooltip: { trigger: "axis" },
      xAxis: { name: "电压(V)", type: "value" },
      yAxis: { name: "电流(A)", type: "value" },
      series: [
        {
          data: curveData,
          type: "line",
          smooth: true,
          areaStyle: {},
        },
      ],
    }),
    [curveData]
  );

  const errTag =
    status.err === 0 ? (
      <Tag color="green">正常</Tag>
    ) : (
      <Tag color="red">故障 {status.err}</Tag>
    );

  return (
    <div>
      <div className="card-row">
        <Card>
          <Statistic title="电压" value={status.v} suffix="V" precision={2} />
        </Card>
        <Card>
          <Statistic title="电流" value={status.i} suffix="A" precision={2} />
        </Card>
        <Card>
          <Statistic title="功率" value={status.p} suffix="W" precision={2} />
        </Card>
        <Card>
          <Statistic title="温度" value={status.t} suffix="℃" precision={1} />
        </Card>
        <Card>
          <Statistic title="状态" valueRender={() => errTag} />
        </Card>
      </div>

      <Card
        title="智能诊断面板"
        extra={
          <Space>
            <Button type="primary" onClick={handleScan}>
              开始体检
            </Button>
            <Button onClick={handleReset}>复位报警</Button>
          </Space>
        }
      >
        <ReactECharts option={chartOption} style={{ height: 380 }} />
      </Card>

      <div className="bottom-row">
        <Card title="连接说明">
          <Paragraph>
            前端通过 WSS 直连巴法云 `wss://bemfa.com:9504/wss`，使用 UID 作为
            Client ID。Topic 使用单一主题 `{TOPIC}`，数据/指令走 `{TOPIC}/set`。
          </Paragraph>
          <Paragraph>
            后端 Django 作为旁路监听，TCP 9501 入库，提供历史数据 API
            `/api/history` 与 `/api/curve`。
          </Paragraph>
        </Card>

        <Card title="实时日志">
          <div className="log-box">
            <List
              dataSource={logs}
              renderItem={(item) => (
                <List.Item style={{ padding: "2px 0", color: "#7ee787" }}>
                  [{item.ts}] {item.text}
                </List.Item>
              )}
            />
          </div>
        </Card>
      </div>
    </div>
  );
};

export default Dashboard;

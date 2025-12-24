import { Card, Descriptions, Typography } from "antd";

const { Paragraph, Text } = Typography;

const Settings = () => {
  const uid = import.meta.env.VITE_BEMFA_UID || "(未配置)";
  const topic = import.meta.env.VITE_BEMFA_TOPIC || "PV001";

  return (
    <Card title="系统设置（开发态）">
      <Descriptions bordered column={1}>
        <Descriptions.Item label="巴法云 UID (Client ID)">
          <Text code>{uid}</Text>
        </Descriptions.Item>
        <Descriptions.Item label="Topic">
          <Text code>{topic}</Text>
        </Descriptions.Item>
        <Descriptions.Item label="后端 API">
          <Text code>/api/*</Text>
        </Descriptions.Item>
      </Descriptions>

      <Paragraph style={{ marginTop: 16 }}>
        前端配置来自 <Text code>frontend/.env</Text> 的{" "}
        <Text code>VITE_BEMFA_UID</Text> / <Text code>VITE_BEMFA_TOPIC</Text>。
        后端旁路监听使用 <Text code>BEMFA_UID</Text> /{" "}
        <Text code>BEMFA_TOPIC</Text>（一键脚本会从前端 .env 自动读取）。
      </Paragraph>
    </Card>
  );
};

export default Settings;


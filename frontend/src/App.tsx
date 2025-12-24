import { useState } from "react";
import { Layout, Menu } from "antd";
import {
  BarChartOutlined,
  HistoryOutlined,
  SettingOutlined,
} from "@ant-design/icons";
import Dashboard from "./components/Dashboard";
import History from "./components/History";
import Settings from "./components/Settings";
import "./styles.css";

const { Header, Content } = Layout;

const App = () => {
  const [active, setActive] = useState<"dashboard" | "history" | "settings">(
    "dashboard"
  );

  return (
    <Layout>
      <Header style={{ display: "flex", alignItems: "center" }}>
        <div className="logo">PV Fault Diagnosis</div>
        <Menu
          theme="dark"
          mode="horizontal"
          selectedKeys={[active]}
          onClick={(e) =>
            setActive(e.key as "dashboard" | "history" | "settings")
          }
          items={[
            { key: "dashboard", label: "实时监控", icon: <BarChartOutlined /> },
            { key: "history", label: "历史数据", icon: <HistoryOutlined /> },
            { key: "settings", label: "系统设置", icon: <SettingOutlined /> },
          ]}
        />
      </Header>
      <Content style={{ padding: 20 }}>
        {active === "dashboard" ? (
          <Dashboard />
        ) : active === "history" ? (
          <History />
        ) : (
          <Settings />
        )}
      </Content>
    </Layout>
  );
};

export default App;

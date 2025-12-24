import { useEffect, useMemo, useState } from "react";
import { Button, Card, Space, Table, Tag, message, Select } from "antd";
import type { ColumnsType } from "antd/es/table";
import ReactECharts from "echarts-for-react";

type HistoryItem = {
  id?: number;
  timestamp: string;
  voltage: number;
  current: number;
  temperature: number;
  error_code: number;
};

type ApiResp<T> = { code: number; data?: T; msg?: string };

type CurveMeta = { id: number; timestamp: string };

const errLabel = (code: number) => {
  switch (code) {
    case 0:
      return { text: "正常", color: "green" as const };
    case 1:
      return { text: "遮挡", color: "gold" as const };
    case 2:
      return { text: "热斑", color: "red" as const };
    case 3:
      return { text: "短路/断路", color: "volcano" as const };
    default:
      return { text: `未知(${code})`, color: "default" as const };
  }
};

const History = () => {
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<HistoryItem[]>([]);
  const [curve, setCurve] = useState<{ v: number; i: number }[] | null>(null);
  const [curveLoading, setCurveLoading] = useState(false);
  const [curveMetas, setCurveMetas] = useState<CurveMeta[]>([]);
  const [selectedCurveId, setSelectedCurveId] = useState<number | null>(null);

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const resp = (await fetch("/api/history/").then((r) => r.json())) as ApiResp<
        HistoryItem[]
      >;
      if (resp.code !== 200 || !resp.data) {
        throw new Error(resp.msg || "history api error");
      }
      setRows(resp.data);
    } catch (e: any) {
      message.error(`历史记录获取失败：${e?.message || e}`);
    } finally {
      setLoading(false);
    }
  };

  const fetchCurveMetas = async () => {
    try {
      const resp = (await fetch("/api/curves/?limit=10").then((r) =>
        r.json()
      )) as ApiResp<CurveMeta[]>;
      if (resp.code !== 200 || !resp.data) return;
      setCurveMetas(resp.data);
      if (resp.data.length > 0 && selectedCurveId === null) {
        setSelectedCurveId(resp.data[0].id);
      }
    } catch {
      // ignore
    }
  };

  const fetchCurve = async (curveId?: number | null) => {
    setCurveLoading(true);
    try {
      const url = curveId ? `/api/curve/${curveId}/` : "/api/curve/";
      const resp = (await fetch(url).then((r) => r.json())) as ApiResp<
        { v: number; i: number }[]
      >;
      if (resp.code !== 200 || !resp.data) {
        throw new Error(resp.msg || "curve api error");
      }
      setCurve(resp.data);
      message.success("已加载最近一次 IV 曲线");
    } catch (e: any) {
      message.error(`IV曲线获取失败：${e?.message || e}`);
    } finally {
      setCurveLoading(false);
    }
  };

  useEffect(() => {
    void fetchHistory();
    void fetchCurveMetas();
  }, []);

  const columns: ColumnsType<HistoryItem> = [
    {
      title: "时间",
      dataIndex: "timestamp",
      key: "timestamp",
    },
    {
      title: "电压(V)",
      dataIndex: "voltage",
      key: "voltage",
      render: (v: number) => v.toFixed(2),
    },
    {
      title: "电流(A)",
      dataIndex: "current",
      key: "current",
      render: (v: number) => v.toFixed(2),
    },
    {
      title: "温度(℃)",
      dataIndex: "temperature",
      key: "temperature",
      render: (v: number) => v.toFixed(1),
    },
    {
      title: "故障",
      dataIndex: "error_code",
      key: "error_code",
      render: (code: number) => {
        const { text, color } = errLabel(code);
        return <Tag color={color}>{text}</Tag>;
      },
    },
  ];

  const curveData = useMemo(() => {
    if (!curve) return [];
    return curve
      .map((pt) => [pt.v, pt.i] as [number, number])
      .sort((a, b) => a[0] - b[0]);
  }, [curve]);

  const chartOption = useMemo(
    () => ({
      title: { text: "最近一次 I-V 曲线（数据库）" },
      tooltip: { trigger: "axis" },
      xAxis: { name: "电压(V)", type: "value" },
      yAxis: { name: "电流(A)", type: "value" },
      series: [
        {
          data: curveData,
          type: "line",
          smooth: true,
        },
      ],
    }),
    [curveData]
  );

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 16 }}>
      <Card
        title="故障历史（最近 10 条）"
        extra={
          <Space>
            <Button onClick={fetchHistory} loading={loading}>
              刷新
            </Button>
          </Space>
        }
      >
        <Table
          rowKey={(r) => String(r.id ?? r.timestamp)}
          columns={columns}
          dataSource={rows}
          loading={loading}
          pagination={false}
        />
      </Card>

      <Card
        title="IV 曲线（历史）"
        extra={
          <Space>
            <Select
              style={{ width: 260 }}
              placeholder="选择曲线记录"
              value={selectedCurveId ?? undefined}
              options={curveMetas.map((m) => ({
                value: m.id,
                label: `#${m.id} ${m.timestamp}`,
              }))}
              onChange={(v) => setSelectedCurveId(v)}
            />
            <Button
              onClick={() => fetchCurve(selectedCurveId)}
              loading={curveLoading}
              disabled={!selectedCurveId}
            >
              加载所选曲线
            </Button>
            <Button onClick={fetchCurveMetas}>刷新列表</Button>
          </Space>
        }
      >
        <ReactECharts option={chartOption} style={{ height: 360 }} />
      </Card>
    </div>
  );
};

export default History;

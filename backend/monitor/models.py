from django.db import models


class DeviceStatus(models.Model):
    """存储故障记录与关键状态"""

    timestamp = models.DateTimeField(auto_now_add=True)
    voltage = models.FloatField(help_text="电压(V)")
    current = models.FloatField(help_text="电流(A)")
    temperature = models.FloatField(help_text="温度(℃)")
    error_code = models.IntegerField(help_text="故障码: 0正常, 1遮挡, 2热斑, 3短路/断路")

    class Meta:
        ordering = ["-timestamp"]

    def __str__(self) -> str:
        return f"{self.timestamp} err={self.error_code}"


class IVCurveRecord(models.Model):
    """存储IV曲线数据"""

    timestamp = models.DateTimeField(auto_now_add=True)
    curve_data = models.JSONField(help_text="JSON格式点坐标数组")

    class Meta:
        ordering = ["-timestamp"]

    def __str__(self) -> str:
        return f"IVCurve {self.timestamp}"

from rest_framework.views import APIView
from rest_framework.response import Response
from .models import DeviceStatus, IVCurveRecord


class HealthView(APIView):
    def get(self, request):
        return Response({"code": 200, "msg": "ok"})


class HistoryView(APIView):
    def get(self, request):
        """
        仅返回故障/异常状态（err!=0）记录：最近 10 条。
        """
        logs = list(DeviceStatus.objects.all()[:10].values())
        return Response({"code": 200, "data": logs})


class CurveView(APIView):
    def get(self, request):
        """
        返回最近一次 IV 曲线。
        """
        last_curve = IVCurveRecord.objects.first()
        if last_curve:
            return Response({"code": 200, "data": last_curve.curve_data})
        return Response({"code": 404, "msg": "No data"})


class CurvesView(APIView):
    def get(self, request):
        """
        返回最近 N 条 IV 曲线的元信息（默认10条）。
        """
        try:
            limit = int(request.query_params.get("limit", "10"))
        except ValueError:
            limit = 10
        limit = max(1, min(limit, 50))

        rows = list(
            IVCurveRecord.objects.all()[:limit].values("id", "timestamp")
        )
        return Response({"code": 200, "data": rows})


class CurveByIdView(APIView):
    def get(self, request, curve_id: int):
        """
        按ID返回指定 IV 曲线。
        """
        curve = IVCurveRecord.objects.filter(id=curve_id).first()
        if not curve:
            return Response({"code": 404, "msg": "No data"})
        return Response({"code": 200, "data": curve.curve_data})

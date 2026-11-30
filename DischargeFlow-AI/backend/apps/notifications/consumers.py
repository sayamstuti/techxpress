from channels.generic.websocket import AsyncJsonWebsocketConsumer


class HospitalUpdatesConsumer(AsyncJsonWebsocketConsumer):
    async def connect(self):
        user = self.scope.get("user")
        if not user or not user.is_authenticated:
            await self.close(code=4001)
            return

        self.user_group = f"user_{user.id}"
        self.hospital_group = f"hospital_{user.hospital_id}" if user.hospital_id else None

        await self.channel_layer.group_add(self.user_group, self.channel_name)
        if self.hospital_group:
            await self.channel_layer.group_add(self.hospital_group, self.channel_name)

        await self.accept()
        await self.send_json({"type": "connection_established", "user_id": str(user.id)})

    async def disconnect(self, close_code):
        if hasattr(self, "user_group"):
            await self.channel_layer.group_discard(self.user_group, self.channel_name)
        if getattr(self, "hospital_group", None):
            await self.channel_layer.group_discard(self.hospital_group, self.channel_name)

    async def receive_json(self, content, **kwargs):
        if content.get("type") == "ping":
            await self.send_json({"type": "pong"})

    async def hospital_event(self, event):
        await self.send_json(
            {
                "type": "hospital_event",
                "event_type": event["event_type"],
                "payload": event["payload"],
                "timestamp": event["timestamp"],
            }
        )

    async def user_notification(self, event):
        await self.send_json(
            {
                "type": "notification",
                "notification": event["notification"],
            }
        )

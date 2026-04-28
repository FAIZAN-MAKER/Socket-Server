import express from 'express';
import dotenv from 'dotenv';
import http from 'http';
import { Server } from 'socket.io';

dotenv.config();

const app = express();
const server = http.createServer(app);
const port = process.env.PORT || 4000;

const io = new Server(server, {
  cors: {
  origin: "*",
},
});

const isNonEmptyString = (value) => typeof value === "string" && value.trim().length > 0;
const isValidNumber = (value) => typeof value === "number" && Number.isFinite(value);

io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);

  socket.on('join-delivery-room', () => {
    socket.join('delivery-boy-room');
    console.log(`Socket ${socket.id} joined delivery room`);
  });

  socket.on('join-room', (roomId) => {
    if (!isNonEmptyString(roomId)) return;
    socket.join(roomId);
    console.log(`Socket ${socket.id} joined room: ${roomId}`);
  });

  socket.on('leave-room', (roomId) => {
    if (!isNonEmptyString(roomId)) return;
    socket.leave(roomId);
    console.log(`Socket ${socket.id} left room: ${roomId}`);
  });

  socket.on('update-location', (data) => {
    if (!data || typeof data !== "object") return;
    const { orderId, latitude, longitude, driverId } = data;
    if (
      !isNonEmptyString(orderId) ||
      !isNonEmptyString(driverId) ||
      !isValidNumber(latitude) ||
      !isValidNumber(longitude)
    ) {
      return;
    }
    console.log(`Location update for order ${orderId}:`, { latitude, longitude, driverId });
    socket.to(orderId).emit('location-updated', {
      orderId,
      latitude,
      longitude,
      driverId,
      timestamp: Date.now(),
    });
  });

  socket.on('order-status-update', (data) => {
    if (!data || typeof data !== "object") return;
    const { orderId, status, userId, deliveryBoyId } = data;
    if (!isNonEmptyString(orderId) || !isNonEmptyString(status)) return;
    if (userId !== undefined && !isNonEmptyString(userId)) return;
    if (deliveryBoyId !== undefined && !isNonEmptyString(deliveryBoyId)) return;
    console.log(`Order ${orderId} status updated to: ${status}`);
    io.to('delivery-boy-room').emit('order-status-changed', { orderId, status });
    if (userId) io.to(`user-${userId}`).emit('order-status-changed', { orderId, status });
  });

  socket.on('order-accepted', (data) => {
    if (!data || typeof data !== "object") return;
    const { orderId, deliveryBoy, userId } = data;
    if (!isNonEmptyString(orderId)) return;
    if (userId !== undefined && !isNonEmptyString(userId)) return;
    console.log(`Order ${orderId} accepted by delivery boy:`, deliveryBoy?.name);
    if (userId) io.to(`user-${userId}`).emit('order-accepted', { orderId, deliveryBoy });
  });

  socket.on('order-rejected', (data) => {
    if (!data || typeof data !== "object") return;
    const { orderId, userId } = data;
    if (!isNonEmptyString(orderId)) return;
    if (userId !== undefined && !isNonEmptyString(userId)) return;
    console.log(`Order ${orderId} rejected`);
    io.to('delivery-boy-room').emit('order-status-changed', { orderId, status: 'out for delivery' });
    if (userId) io.to(`user-${userId}`).emit('order-status-changed', { orderId, status: 'out for delivery' });
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

server.listen(port, () => {
  console.log(`Socket server is running on port ${port}`);
});

app.get("/", (req, res) => {
  res.send("Socket server running");
});
import {Server} from "socket.io";
import express from "express";
import {createServer} from "http";
const PORT = Number(process.env.PORT || 9900);

const expressServer = express();
const httpServer = createServer(expressServer);

const rooms: Record<string, {
    id: string,
    players: {
      id: string,
      name: string,
      role: 'admin' | 'player' | 'lobby',
    }[]
}> = {}

const socketServer = new Server(httpServer, {
    cors: {
        origin: "http://localhost:3300"
    }
});

socketServer.on('connection', (client) => {
    console.log('new connection', client.id);
    client.emit('id', client.id);
    client.on('create_room', (roomName) => {
        const roomId = Math.floor(Math.random() * 100000).toString()
        client.emit('room', roomId);
        console.log({newRoomId: roomId});
        rooms[roomId] = {
            id: roomId,
            players: [
                {
                    id: client.id,
                    name: client.id,
                    role: 'admin'
                }
            ]
        }
        socketServer.emit(roomId + 'updates', rooms[roomId]);
    });
    client.on('join_room', (roomId) => {
        const roomIds = Object.keys(rooms);
        if(!roomIds.includes(roomId)){
            return client.emit('alert', {
                message: 'Room not found :(',
                type: 'warn'
            })
        }
        client.emit('room', roomId);
    });
});

httpServer.listen(PORT, () => {
    console.log(`Listening to ${PORT}`);
});

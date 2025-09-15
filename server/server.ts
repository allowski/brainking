import {Server} from "socket.io";
import express from "express";
import {createServer} from "http";
import {mkdirSync, readFileSync} from "fs";
import {writeFileSync} from "node:fs";
import * as fs from "node:fs";
import {nanoid} from "nanoid";
import * as path from "node:path";
const PORT = Number(process.env.PORT || 9900);

const expressServer = express();
const httpServer = createServer(expressServer);

type Room = {
    id: string,
    name: string,
    createdAt: number,
    players: {
        id: string,
        name: string,
        role: 'admin' | 'player' | 'lobby',
        joinedAt: number,
    }[],
    messages: {message: string, createdAt: number, clientId: string}[]
};

const rooms: Record<string, Room> = {}

const socketServer = new Server(httpServer, {
    cors: {
        origin: "http://localhost:3300"
    }
});

const roomIdExists = (roomId: string): boolean => {
    const roomIds = Object.keys(rooms);
    if(roomIds.includes(roomId))
        return true;
    const dataFile = `data/${roomId}.json`;
    if(!fs.existsSync(dataFile)) {
        return false;
    }
    rooms[roomId] = JSON.parse(readFileSync(dataFile).toString('utf-8'));
    return true;
};

const updateGames = (roomId: string, data: Room) => {
    socketServer.emit(roomId + 'updates', data);
    mkdirSync('data/', {recursive: true});
    writeFileSync(`data/${roomId}.json`, JSON.stringify(data));
};

const sendMessage = (roomId: string, message: string, clientId: string) => {
    console.log('message', message, 'to room', message);
    rooms[roomId].messages = [
        ...(rooms[roomId].messages ?? []),
        {
            message,
            createdAt: Date.now(),
            clientId: clientId,
        }
    ]
    updateGames(roomId, rooms[roomId])
}

socketServer.on('connection', (client) => {
    console.log('new connection', client.id);
    client.emit('id', client.id);
    client.on('create_room', (roomName: string) => {
        const roomId = nanoid(6)
        client.emit('room', roomId);
        console.log({newRoomId: roomId});
        rooms[roomId] = {
            id: roomId,
            name: roomName,
            createdAt: Date.now(),
            players: [
                {
                    id: client.id,
                    name: client.id,
                    role: 'admin',
                    joinedAt: Date.now(),
                }
            ],
            messages: [],
        }
        client.data.roomId = roomId;
        updateGames(roomId, rooms[roomId])
    });
    client.on('join_room', (roomId) => {
        if(!roomIdExists(roomId)){
            return client.emit('alert', {
                message: 'Room not found :(',
                type: 'warn'
            });
        }
        client.emit('room', roomId);
        client.data.roomId = roomId;
        rooms[roomId].players = [
            ...rooms[roomId].players,
            {
                id: client.id,
                name: client.data.name,
                role: 'player',
                joinedAt: Date.now(),
            }
        ];
        rooms[roomId].messages = [
            ...rooms[roomId].messages,
            {
                message: `${client.data.name} joined room`,
                createdAt: Date.now(),
                clientId: 'system'
            },
        ];
        updateGames(roomId, rooms[roomId])
    });
    client.on('set_player_name', (name) => {
        const {roomId, name: oldName} = client.data;
        if(!roomIdExists(roomId)){
            return client.emit('alert', {
                message: 'Room not found :(',
                type: 'warn'
            });
        }
        client.data.name = name;
        client.emit('name', name);
        rooms[roomId].players =  rooms[roomId].players.map(player => {
            if(player.id === client.id) {
                return {
                    ...player,
                    name: name,
                }
            }
            return player;
        });

        rooms[roomId].messages = [
            ...rooms[roomId].messages,
            {
                message: `${oldName} changed its name to ${name}`,
                createdAt: Date.now(),
                clientId: 'system'
            },
        ]

        updateGames(roomId, rooms[roomId])
    });
    client.on('disconnect', () => {
        const {roomId, name} = client.data;
        if(!roomIdExists(roomId)){
            return client.emit('alert', {
                message: 'Room not found :(',
            })
        }
        rooms[roomId].players =  rooms[roomId].players.filter(player => {
            return (player.id !== client.id)
        });
        rooms[roomId].messages = [
            ...rooms[roomId].messages,
            {
                message: `${name} left the game`,
                createdAt: Date.now(),
                clientId: 'system'
            },
        ]
        updateGames(roomId, rooms[roomId])
    });
    client.on('quit', () => {
        const {roomId, name} = client.data;
        if(!roomIdExists(roomId)){
            return client.emit('alert', {
                message: 'Room not found :(',
            })
        }
        rooms[roomId].players =  rooms[roomId].players.filter(player => {
            return (player.id !== client.id)
        });
        rooms[roomId].messages = [
            ...rooms[roomId].messages,
            {
                message: `${name} left the game`,
                createdAt: Date.now(),
                clientId: 'system'
            },
        ]
        updateGames(roomId, rooms[roomId]);
        client.emit('clear', roomId);
    });
    client.on('send_message', ({message}) => {
        const {roomId} = client.data;
        if(!roomIdExists(roomId)){
            return client.emit('alert', {
                message: 'Room not found :(',
            })
        }
        sendMessage(roomId, message, client.id);
    })
});

expressServer.use(express.static(path.resolve('./public/')));

httpServer.listen(PORT, () => {
    console.log(`Listening to ${PORT}`);
});

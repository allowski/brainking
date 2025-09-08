import React, {useState} from 'react';
import logo from './logo.svg';
import './App.css';
import {io} from "socket.io-client";

const socket = io('ws://localhost:9900');

function Room({
  create, join
}: {
  create: (room: string) => void,
  join: (roomId: string) => void,
}) {
  const [input, setInput] = useState('');
  const [mode, setMode] = useState<'idle'|'create'|'join'>('idle');

  if(mode === 'idle') {
    return <div className={"window"}>
      <button onClick={() => setMode('create')}>Create game</button>
      <button onClick={() => setMode('join')}>Join game</button>
    </div>
  }
  if(mode === 'create') {
    return <div className={"window"}>
      <h2>Start a new game</h2>
      <input placeholder={'Enter a name'} value={input} onChange={(e) => setInput(e.target.value)} />
      <button onClick={() => create(input)}>Create</button>
      <button className={'danger'} onClick={() => setMode('idle')}>Cancel</button>
    </div>
  }

  return <div className={"window"}>
    <h2>Join game</h2>
    <input value={input} onChange={(e) => setInput(e.target.value)} />
    <button className={'danger'} onClick={() => join(input)}>Join</button>
  </div>
}
function App() {

  const [id, setId] = useState(null);
  const [room, setRoom] = useState(null);
  const [roomState, setRoomState] = useState(null);

  socket.connect();

  socket.on('id', (newId) => {
    setId(newId);
  });

  socket.on('room', (roomId) => {
    setRoom(roomId);
    socket.on(roomId + 'updates', (state) => {
      setRoomState(state);
    });
  })

  const createRoom = (roomName: string) => {
    socket.emit('create_room', roomName);
  }

  const joinRoom = (roomId: string) => {
    socket.emit('join_room', roomId);
  }

  if(!id){
    return <h4>Connecting..</h4>
  }

  if(!room){
    return <div className={'fullscreen-center-window'}>
      <Room {...{create: createRoom, join: joinRoom}} />
    </div>
  }


  return (
    <div className="App">
      <h5>Player-ID: {id}</h5>
      <h5>Game-ID: {room}</h5>
    </div>
  );
}

export default App;

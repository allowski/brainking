import React, {useEffect, useState} from 'react';
import logo from './logo.svg';
import './App.css';
import {io} from "socket.io-client";

const socket = io('ws://localhost:9900');
socket.connect();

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

function ChooseName({setMyName}: {setMyName: (name: string) => void}) {
  const [input, setInput] = useState('');
  return  <div className={"window"}>
    <h2>Pick a name</h2>
    <input placeholder={"What's your name?"} value={input} onChange={(e) => setInput(e.target.value)} />
    <button className={'danger'} onClick={() => setMyName(input)}>Join</button>
  </div>;
}

function App() {

  const [id, setId] = useState(null);
  const [message, setMessage] = useState('');
  const [name, setName] = useState(null);
  const [room, setRoom] = useState(null);
  const [roomState, setRoomState] = useState<{
    id: string,
    name: string,
    players: {
      name: string,
      id: string,
      role: string,
    }[],
    messages: {
      message: string,
      createdAt: number,
      clientId: string,
    }[]
  }|null>(null);

  socket.on('alert', ({message}) => {
    //alert(message);
    console.log('message', message);
  })

  socket.on('id', (newId) => {
    setId(newId);
    localStorage.setItem('player-data-id', newId);
  });

  const updateRoomState = (state: any) => {
    setRoomState(state);
  };

  socket.on('room', (roomId) => {
    setRoom(roomId);
    localStorage.setItem('player-data-room', roomId);
    socket.on(roomId + 'updates', updateRoomState);
  })

  socket.on('name', (name) => {
    setName(name);
    localStorage.setItem('player-data-name', name);
  });

  socket.on('clear', (roomId) => {
    setRoom(null);
    setRoomState(null);
    socket.off(roomId + 'updates', updateRoomState);
    socket.off(roomId + 'messages');
  });

  const createRoom = (roomName: string) => {
    socket.emit('create_room', roomName);
  }

  const joinRoom = (roomId: string) => {
    socket.emit('join_room', roomId);
    if(name){
      setMyName(name);
    }
  }

  const setMyName = (name: string) => {
    socket.emit('set_player_name', name);
  }

  const quit = () => {
    socket.emit('quit');
  };

  const sendMessage = (messsage: string) => {
    socket.emit('send_message', {
      message
    });
  }

  useEffect(() => {
    const myName = localStorage.getItem('player-data-name');
    if(myName){
      setMyName(myName);
    }
    const myRoom = localStorage.getItem('player-data-room');
    if(myRoom){
      joinRoom(myRoom);
    }
  }, []);

  if(!id){
    return <h4>Connecting..</h4>
  }

  if(!room){
    return <div className={'fullscreen-center-window'}>
      <Room {...{create: createRoom, join: joinRoom}} />
    </div>
  }

  if(!roomState){
    return <h5>Loading game..</h5>
  }

  if(!name) {
    return <ChooseName setMyName={setMyName} />
  }

  return (
    <div className="App">
      <h5>Player-ID: {id}</h5>
      <h5>Player-Name: {name}</h5>
      <h5>Game-ID: {room}</h5>
      <button className={'danger'} onClick={() => quit()}>Quit</button>
      <ol>
        {roomState.players.map(({name, id}) => <li key={id}>{name}</li>)}
      </ol>
      <input value={message} onChange={(e) => setMessage(e.target.value)}/>
      <button disabled={message?.trim().length === 0} onClick={() => sendMessage(message)}>Send message</button>
      <ol>
        {roomState.messages?.map((m) => <li>{m.message}</li>)}
      </ol>
    </div>
  );
}

export default App;

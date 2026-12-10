import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { bus } from '../lib/bus.js';
import { loadRoomChunk } from './entry.js';
import { parseRoomHash, roomHashFor } from './roomHash.js';
import Candles from './Candles.jsx';
import './room.css';

const ObservatoryRoom = lazy(loadRoomChunk);
const bareUrl = () => window.location.pathname + window.location.search;
const calibrating = () => import.meta.env.DEV && new URLSearchParams(window.location.search).has('room-calibrate');

class Boundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(err) { console.error('The Observatory Room could not open', err); this.props.onFail(); }
  render() { return this.state.failed ? null : this.props.children; }
}

// Decides when the room is open and keeps the URL in step with it:
// #room, #room/telescope, #room/gallery, #room/radio. Browser Back closes one level.
export default function RoomHost({ ready }) {
  const [session, setSession] = useState(null); // { key, via: 'door' | 'link', opener }
  const [station, setStation] = useState(null);
  const [closing, setClosing] = useState(false);
  const live = useRef(null);
  live.current = session;
  const count = useRef(0);

  const open = useCallback((via, opener, stationId) => {
    const next = { key: ++count.current, via, opener };
    live.current = next;
    setSession(next);
    setStation(stationId);
    setClosing(false);
  }, []);

  useEffect(() => bus.on('room:open', ({ opener }) => {
    if (live.current) return;
    history.pushState({ artDepth: 1 }, '', '#room');
    open('door', opener, null);
  }), [open]);

  useEffect(() => {
    const onPop = () => {
      const at = parseRoomHash(window.location.hash);
      if (!at) { if (live.current) setClosing(true); }
      else if (!live.current) open('link', null, at.station);
      else setStation(at.station);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [open]);

  // A shared link opens the room once the loader has finished.
  useEffect(() => {
    if (!ready || live.current) return;
    const at = parseRoomHash(window.location.hash) ?? (calibrating() ? { station: null } : null);
    if (at) open('link', null, at.station);
  }, [ready, open]);

  const onStation = useCallback((id) => {
    const state = history.state;
    if (id) {
      if (state?.artStation) history.replaceState(state, '', roomHashFor(id));
      else history.pushState({ artDepth: (state?.artDepth ?? 0) + 1, artStation: true }, '', roomHashFor(id));
      setStation(id);
    } else if (state?.artStation) history.back();
    else {
      history.replaceState(state, '', '#room');
      setStation(null);
    }
  }, []);

  const onExit = useCallback(() => {
    const depth = history.state?.artDepth ?? 0;
    if (live.current?.via === 'door' && depth > 0) history.go(-depth); // popstate closes the room
    else {
      history.replaceState(null, '', bareUrl());
      setClosing(true);
    }
  }, []);

  const onClosed = useCallback(() => {
    live.current = null;
    setSession(null);
    setStation(null);
    setClosing(false);
    const at = parseRoomHash(window.location.hash); // Forward was pressed while it was closing
    if (at) open('link', null, at.station);
  }, [open]);

  if (!session) return null;
  return createPortal(
    <Boundary key={session.key} onFail={onClosed}>
      <Suspense fallback={<Candles />}>
        <ObservatoryRoom via={session.via} opener={session.opener} station={station} closing={closing}
          onStation={onStation} onExit={onExit} onClosed={onClosed} />
      </Suspense>
    </Boundary>,
    document.body,
  );
}

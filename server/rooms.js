'use strict';
const crypto = require('crypto');
const { Room, GameError, fail } = require('./room');
const { NapoleonRoom } = require('./napoleon');

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O/1/I/L

class RoomManager {
  constructor() { this.rooms = new Map(); }

  newCode() {
    for (let tries = 0; tries < 1000; tries++) {
      let c = '';
      for (let i = 0; i < 6; i++) c += CODE_CHARS[crypto.randomInt(CODE_CHARS.length)];
      if (!this.rooms.has(c)) return c;
    }
    fail('Server is busy. Try again.');
  }

  create(name, avatar, game) {
    if (this.rooms.size >= 500) fail('Server is busy. Try again later.');
    const Kind = game === 'napoleon' ? NapoleonRoom : Room;
    const room = new Kind(this.newCode());
    this.rooms.set(room.code, room);
    const p = room.addPlayer(name, avatar);
    return { room, player: p };
  }

  get(code) {
    return this.rooms.get(String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''));
  }

  join(code, name, avatar) {
    const room = this.get(code);
    if (!room) fail('Room not found. Check the code.');
    if (room.phase !== 'lobby') return { room, player: room.reclaim(name) };
    return { room, player: room.addPlayer(name, avatar) };
  }

  resume(token) {
    for (const room of this.rooms.values()) {
      const seat = room.seatOfToken(token);
      if (seat >= 0) return { room, player: room.players[seat] };
    }
    return null;
  }

  sweep(maxIdleMs) {
    const now = Date.now();
    for (const [code, room] of this.rooms) {
      if (room.connectedCount === 0 && now - room.lastActive > maxIdleMs) this.rooms.delete(code);
    }
  }
}

module.exports = { Room, NapoleonRoom, RoomManager, GameError };

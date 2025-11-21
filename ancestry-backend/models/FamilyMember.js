const mongoose = require('mongoose');

const MemberSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  role: String,
  gender: String,
  contact: String,
  address: String,
  age: Number,    // Added Age field
  photo: String, 
  audio: String
});

const ConnectionSchema = new mongoose.Schema({
  from: String, 
  to: String,   
  label: String 
});

const Member = mongoose.model('Member', MemberSchema);
const Connection = mongoose.model('Connection', ConnectionSchema);

module.exports = { Member, Connection };
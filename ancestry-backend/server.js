require('dotenv').config(); // Load environment variables
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const { Member, Connection } = require('./models/FamilyMember');

const app = express();
// Cloud hosts (like Render) assign a dynamic port, we must use it.
const PORT = process.env.PORT || 5000; 

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));

// MongoDB Connection
// We use an Environment Variable for the URL so your password isn't hardcoded
const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/ancestry_nexus';

mongoose.connect(mongoUri, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => console.log('✅ Connected to MongoDB'))
.catch(err => console.error('❌ MongoDB Connection Error:', err));

// --- ROUTES ---

// Test Route (To check if server is online)
app.get('/', (req, res) => {
    res.send('Ancestry Nexus API is Running!');
});

// 1. Get All Data
app.get('/api/tree', async (req, res) => {
  try {
    const members = await Member.find();
    const connections = await Connection.find();
    res.json({ members, connections });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Add New Member
app.post('/api/member', async (req, res) => {
  try {
    const { member, connections } = req.body;
    const newMember = new Member(member);
    await newMember.save();

    if (connections && Array.isArray(connections) && connections.length > 0) {
      await Connection.insertMany(connections);
    }
    res.status(201).json({ message: "Member added successfully" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. UPDATE Member
app.put('/api/member/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { connections, ...memberData } = req.body;

    await Member.findOneAndUpdate({ id }, memberData, { new: true });

    if (connections) {
        await Connection.deleteMany({ to: id }); 
        if (connections.length > 0) {
            await Connection.insertMany(connections); 
        }
    }
    res.json({ message: "Updated successfully" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4. Delete Member
app.delete('/api/member/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await Member.deleteOne({ id });
    await Connection.deleteMany({ $or: [{ from: id }, { to: id }] });
    res.json({ message: "Deleted successfully" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
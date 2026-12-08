require('dotenv').config();
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const Customer = require('./models/Customer');
const Hub = require('./models/Hub');
const Parcel = require('./models/Parcel');

async function seedDatabase() {
  await connectDB(process.env.MONGO_URI);

  await Promise.all([
    Customer.deleteMany({}),
    Hub.deleteMany({}),
    Parcel.deleteMany({}),
  ]);

  const [agentPassword, customerPassword] = await Promise.all([
    bcrypt.hash('Agent@123', 10),
    bcrypt.hash('Customer@123', 10),
  ]);

  const [agent, customer] = await Customer.create([
    {
      name: 'Rohan Mehta',
      email: 'agent@swiftparcel.in',
      password: agentPassword,
      phone: '9876543210',
      role: 'agent',
    },
    {
      name: 'Jay Maniya',
      email: 'jay@swiftparcel.in',
      password: customerPassword,
      phone: '9876501234',
      role: 'customer',
    },
  ]);

  const hubs = await Hub.create([
    {
      name: 'Ahmedabad Central Hub',
      city: 'Ahmedabad',
      pincode: '380001',
      isOperational: true,
    },
    {
      name: 'Vadodara Express Hub',
      city: 'Vadodara',
      pincode: '390001',
      isOperational: true,
    },
    {
      name: 'Surat Sorting Facility',
      city: 'Surat',
      pincode: '395003',
      isOperational: false,
    },
    {
      name: 'Mumbai Western Gateway',
      city: 'Mumbai',
      pincode: '400001',
      isOperational: true,
    },
  ]);

  await Parcel.create([
    {
      trackingId: 'SP1002401',
      customerId: customer._id,
      originHubId: hubs[0]._id,
      destinationCity: 'Bengaluru',
      weightKg: 3.5,
      serviceType: 'express',
      charge: 180,
      status: 'in-transit',
    },
    {
      trackingId: 'SP1002402',
      customerId: customer._id,
      originHubId: hubs[1]._id,
      destinationCity: 'Pune',
      weightKg: 1.5,
      serviceType: 'standard',
      charge: 80,
      status: 'out-for-delivery',
    },
    {
      trackingId: 'SP1002403',
      customerId: customer._id,
      originHubId: hubs[3]._id,
      destinationCity: 'Delhi',
      weightKg: 2.0,
      serviceType: 'express',
      charge: 135,
      status: 'delivered',
    },
    {
      trackingId: 'SP1002404',
      customerId: customer._id,
      originHubId: hubs[0]._id,
      destinationCity: 'Jaipur',
      weightKg: 1.0,
      serviceType: 'standard',
      charge: 70,
      status: 'cancelled',
    },
  ]);

  console.log('[SEED] Seeded 2 accounts (agent + customer), 4 hubs (1 non-operational), and 4 sample parcels.');
  console.log('[SEED] Customer login: jay@swiftparcel.in / Customer@123');
  console.log('[SEED] Agent login:    agent@swiftparcel.in / Agent@123');

  await mongoose.connection.close();
}

seedDatabase().catch((err) => {
  console.error('[SEED] Failed:', err.message);
  process.exit(1);
});

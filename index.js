const express = require('express');
const cors = require('cors');
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
const admin = require("firebase-admin");
require('dotenv').config()
const app = express();
const port = process.env.PORT || 3000;



// index.js
const decoded = Buffer.from(process.env.FIREBASE_SERVICE_KEY, "base64").toString("utf8");
const serviceAccount = JSON.parse(decoded);

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});



console.log();

// middleWare 

app.use(cors());
app.use(express.json());

const verifyFireBaseToken = async(req, res, next) => {

  const authorization = req.headers.authorization;
  if (!authorization) {
    return res.status(401).send({ message: 'unauthorized access' });
  }

  const token = authorization.split(' ')[1];
  if (!token) {
    return res.status(401).send({ message: 'unauthorized access' });
    
  }

  try{
    const decoded = await admin.auth().verifyIdToken(token);
    console.log('inside token', decoded);

    req.token_email = decoded.email;
    next();
  }
  catch{
      return res.status(401).send({ message: 'unauthorized access' });
  }
  

}

app.get('/', (req, res) => {
  res.send('Server is running');
})


const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.v0yodsg.mongodb.net/?appName=Cluster0`;
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});


async function run() {
  try {

    // await client.connect();

    const db = client.db('smart-deals-project-db')
    const productCollection = db.collection('products');
    const bidsCollection = db.collection('productBids');


    // Products apis 
    app.get('/recentProducts', async (req, res) => {
      const cursor = productCollection.find().sort({ created_at: -1 }).limit(6);
      const result = await cursor.toArray();
      res.send(result);
    })


    app.get('/products', async (req, res) => {
      const cursor = productCollection.find();
      const result = await cursor.toArray();
      res.send(result);
    })

    app.get('/products',verifyFireBaseToken, async(req, res) => {
       const email = req.query.email;
      const query = {email: email};
      if (email !== req.token_email) {
        return res.status(403).send({message: "forbidden access"})
        
      }
      const cursor = productCollection.find(query);
      const result = await cursor.toArray();
      res.send(result);
     
    })


    app.get('/products/:id', verifyFireBaseToken, async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await productCollection.findOne(query);
      res.send(result);
    })

    app.patch('/products/:id',verifyFireBaseToken, async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const data = req.body;
      const update = {
        $set: {
          title: data.title,
          category: data.category,
          price_min: data.price_min,
          price_max: data.price_max,
          status: data.status
        }
      }
      const result = await productCollection.updateOne(query, update);
      res.send(result);
    })

    app.post('/products',verifyFireBaseToken, async (req, res) => {
      const newProduct = req.body;
      const result = await productCollection.insertOne(newProduct)
      res.send(result);
    })

    app.delete('/products/:id',verifyFireBaseToken, async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await productCollection.deleteOne(query);
      res.send(result);
    })

    // products bids apis 

    app.get('/productsBids',verifyFireBaseToken, async (req, res) => {
      const email = req.query.email;
      const query = { buyer_email: email };
      if (email !== req.token_email) {
        return res.status(403).send({message: "forbidden access"})
      }
      const cursor = bidsCollection.find(query);
      const result = await cursor.toArray();
      res.send(result);
    })

     app.get('/productsBids/:productId',verifyFireBaseToken, async (req, res) => {
      const productId = req.params.productId;
      const query = {product: productId};
      const cursor = bidsCollection.find(query).sort({bid_price: -1});
      const result = await cursor.toArray();
      res.send(result);
    })

    app.post('/productsBids',verifyFireBaseToken, async (req, res) => {
      const data = req.body;
      const { product, buyer_email } = data;
      const query = { product: product, buyer_email: buyer_email };
      const existingProduct = await bidsCollection.findOne(query);

      if (existingProduct) {
      return res.send({ duplicate: true });

      }

      const result = await bidsCollection.insertOne(data);
      res.send(result);
    })

    app.delete('/productsBids/:id',verifyFireBaseToken, async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await bidsCollection.deleteOne(query);
      res.send(result);
    })



    // await client.db("admin").command({ ping: 1 });
    console.log("Pinged your deployment. You successfully connected to MongoDB!");
  } finally {

  }
}
run().catch(console.dir);

app.listen(port, () => {
  console.log(`Smart deals project is runnin on port${port}`);

})


require('dotenv').config()

const express = require('express')
const cors = require('cors')
const helmet = require('helmet')
const rateLimit = require('express-rate-limit')
const http = require('http')       
const { Server } = require('socket.io') 

const authRoutes = require('./routes/auth')
const uploadRoutes = require('./routes/upload')
const inventoryRoutes = require('./routes/inventory')
const dashboardRoutes = require('./routes/dashboard')
const exportRoutes = require('./routes/export')
const auditRoutes = require('./routes/audit')
const nivRoutes = require('./routes/niv')

const app = express()

const httpServer = http.createServer(app)

const io = new Server(httpServer, {
  cors: {
    origin: [
      process.env.CLIENT_URL,
      process.env.CLIENT_URL_PROD
    ].filter(Boolean),
    methods: ['GET', 'POST']
  }
})

app.set('io', io)

io.on('connection', socket => {
  socket.on('disconnect', () => {})
})

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc:  ["'self'"],
      scriptSrc:   ["'self'"],
      styleSrc:    ["'self'", "'unsafe-inline'"], 
      imgSrc:      ["'self'", "data:", "blob:"],  
      connectSrc:  ["'self'", process.env.CLIENT_URL],
    }
  },
  crossOriginEmbedderPolicy: false  
}))

app.use(cors({
  origin: function(origin, callback) {
    if (!origin) return callback(null, true)

    const allowedOrigins = [
      process.env.CLIENT_URL,          
      process.env.CLIENT_URL_PROD,     
    ].filter(Boolean)

    if (allowedOrigins.includes(origin)) {
      callback(null, true)
    } else {
      callback(new Error(`CORS blocked: ${origin}`))
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}))

app.use(express.json({ limit: '1mb' })) 

const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true, 
  legacyHeaders: false,
  message: { error: 'Too many requests. Please wait 15 minutes.' }
})
app.use(generalLimiter)

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,  
  message: { error: 'Too many auth attempts. Please wait 15 minutes.' }
})
app.use('/api/auth/login',    authLimiter)
app.use('/api/auth/register', authLimiter)

app.use('/api/auth', authRoutes)
app.use('/api/upload', uploadRoutes)
app.use('/api/inventory', inventoryRoutes)
app.use('/api/dashboard', dashboardRoutes)
app.use('/api/export', exportRoutes)
app.use('/api/audit', auditRoutes)
app.use('/api/niv', nivRoutes)

app.get('/health', (req, res) => res.json({ status: 'OK' }))

const PORT = process.env.PORT || 8000
httpServer.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`)
})
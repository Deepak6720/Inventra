const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')
const prisma = require('../lib/prisma')

const register = async (req, res) => {
  try {
    const { name, email, password, role } = req.body

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email and password are required' })
    }

    const existingUser = await prisma.user.findUnique({ where: { email } })
    if (existingUser) {
      return res.status(409).json({ error: 'Email already registered' })
    }

    const hashedPassword = await bcrypt.hash(password, 10)

    const validRoles = ['ADMIN', 'OPERATOR', 'VIEWER']
    const userRole = validRoles.includes(role?.toUpperCase()) 
      ? role.toUpperCase() 
      : 'VIEWER'

    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword, 
        role: userRole
      }
    })

    await prisma.auditLog.create({
      data: {
        action: 'REGISTER',
        details: `New user registered: ${email} with role ${userRole}`,
        userId: user.id
      }
    })

    res.status(201).json({
      message: 'User registered successfully',
      user: { id: user.id, name: user.name, email: user.email, role: user.role }
    })

  } catch (error) {
    console.error('Register error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
}

const login = async (req, res) => {
  try {
    const { email, password } = req.body

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' })
    }

    const user = await prisma.user.findUnique({ where: { email } })
    if (!user) {

      return res.status(401).json({ error: 'Invalid email or password' })
    }

    const isPasswordValid = await bcrypt.compare(password, user.password)
    if (!isPasswordValid) {
      return res.status(401).json({ error: 'Invalid email or password' })
    }


    const token = jwt.sign(
      { userId: user.id, role: user.role, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    )

    await prisma.auditLog.create({
      data: {
        action: 'LOGIN',
        details: `User logged in: ${email}`,
        userId: user.id
      }
    })

    res.json({
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role }
    })

  } catch (error) {
    console.error('Login error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
}

const getMe = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
      select: { id: true, name: true, email: true, role: true, createdAt: true }
    })
    res.json({ user })
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' })
  }
}

module.exports = { register, login, getMe }
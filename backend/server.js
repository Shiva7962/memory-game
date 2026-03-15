const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const app = express();
const port = 3000;
const SECRET_KEY = 'your_super_secret_key_here'; // In production, use env variable

app.use(cors());
app.use(express.json());

// Serve the React memory game
const path = require('path');
app.use('/game', express.static(path.join(__dirname, 'game-dist')));

// Initialize PostgreSQL connection pool
const pool = new Pool({
    host: 'localhost',
    port: 5432,
    database: 'login_logout_app',
    user: 'postgres',
    password: 'postgres',
});

// Create tables on startup
async function initializeDatabase() {
    try {
        await pool.query(`CREATE TABLE IF NOT EXISTS users (
            id SERIAL PRIMARY KEY,
            username VARCHAR(255) UNIQUE,
            password TEXT
        )`);

        await pool.query(`CREATE TABLE IF NOT EXISTS leaderboard (
            id SERIAL PRIMARY KEY,
            username VARCHAR(255),
            moves INTEGER,
            level VARCHAR(50) DEFAULT 'Medium',
            timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`);

        // Migration: Add level column if it doesn't exist (for existing databases)
        await pool.query(`
            DO $$ 
            BEGIN 
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='leaderboard' AND column_name='level') THEN
                    ALTER TABLE leaderboard ADD COLUMN level VARCHAR(50) DEFAULT 'Medium';
                END IF;
            END $$;
        `);

        console.log('Connected to PostgreSQL database.');
    } catch (err) {
        console.error('Error initializing database', err.message);
    }
}

initializeDatabase();

// Register Endpoint
app.post('/register', async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({ error: 'Username and password are required' });
        }

        // Check if user exists
        const existingUser = await pool.query('SELECT username FROM users WHERE username = $1', [username]);
        if (existingUser.rows.length > 0) {
            return res.status(409).json({ error: 'Username already exists' });
        }

        // Hash password and save
        const saltRounds = 10;
        const hashedPassword = await bcrypt.hash(password, saltRounds);

        const result = await pool.query('INSERT INTO users (username, password) VALUES ($1, $2) RETURNING id', [username, hashedPassword]);
        res.status(201).json({ message: 'User registered successfully', userId: result.rows[0].id });

    } catch (error) {
        res.status(500).json({ error: 'Server error', details: error.message });
    }
});

// Login Endpoint
app.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({ error: 'Username and password are required' });
        }

        const result = await pool.query('SELECT * FROM users WHERE username = $1', [username]);
        const user = result.rows[0];

        if (!user) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        // Compare password
        const match = await bcrypt.compare(password, user.password);
        if (!match) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        // Generate JWT token
        const token = jwt.sign({ id: user.id, username: user.username }, SECRET_KEY, { expiresIn: '1h' });

        res.status(200).json({ message: 'Logged in successfully', token });

    } catch (error) {
        res.status(500).json({ error: 'Server error', details: error.message });
    }
});

// Reset Password Endpoint
app.post('/reset-password', async (req, res) => {
    try {
        const { username, newPassword } = req.body;

        if (!username || !newPassword) {
            return res.status(400).json({ error: 'Username and new password are required' });
        }

        const existingUser = await pool.query('SELECT username FROM users WHERE username = $1', [username]);
        if (existingUser.rows.length === 0) {
            return res.status(404).json({ error: 'User not found' });
        }

        // Hash new password and update
        const saltRounds = 10;
        const hashedPassword = await bcrypt.hash(newPassword, saltRounds);

        await pool.query('UPDATE users SET password = $1 WHERE username = $2', [hashedPassword, username]);
        res.status(200).json({ message: 'Password reset successfully' });

    } catch (error) {
        res.status(500).json({ error: 'Server error', details: error.message });
    }
});

// Verify JWT Token Middleware
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (token == null) return res.sendStatus(401);

    jwt.verify(token, SECRET_KEY, (err, user) => {
        if (err) return res.sendStatus(403);
        req.user = user;
        next();
    });
};

// Default Route for Game Score Submission
app.post('/score', authenticateToken, async (req, res) => {
    try {
        const { moves, level } = req.body;
        const username = req.user.username;

        console.log(`[DEBUG] Score submission: user=${username}, moves=${moves}, level=${level}`);

        if (moves === undefined || moves === null) {
            return res.status(400).json({ error: 'Moves score is required' });
        }

        const gameLevel = level || 'Medium';

        const result = await pool.query(
            'INSERT INTO leaderboard (username, moves, level) VALUES ($1, $2, $3) RETURNING id', 
            [username, moves, gameLevel]
        );
        res.status(201).json({ message: 'Score saved successfully!', scoreId: result.rows[0].id });
    } catch (error) {
        res.status(500).json({ error: 'Server error', details: error.message });
    }
});

// Fetch Top 10 Leaderboard Scores
app.get('/leaderboard', async (req, res) => {
    try {
        const { level } = req.query;
        const gameLevel = level || 'Medium';
        
        console.log(`[DEBUG_V3] Fetching leaderboard for level: ${gameLevel}`);
        
        const result = await pool.query(
            'SELECT username, moves, level, timestamp FROM leaderboard WHERE level = $1 ORDER BY moves ASC LIMIT 10',
            [gameLevel]
        );
        res.status(200).json(result.rows);
    } catch (error) {
        res.status(500).json({ error: 'Server error', details: error.message });
    }
});

// Fetch Personal Stats for Logged-In User
app.get('/profile/stats', authenticateToken, async (req, res) => {
    try {
        const username = req.user.username;

        // Query 1: Overall stats
        const overallResult = await pool.query(`
            SELECT 
                COUNT(*) as "totalGames",
                MIN(moves) as "bestScore"
            FROM leaderboard WHERE username = $1
        `, [username]);

        // Query 2: Breakdown by level
        const levelResult = await pool.query(`
            SELECT 
                level,
                COUNT(*) as "count",
                MIN(moves) as "best"
            FROM leaderboard 
            WHERE username = $1 
            GROUP BY level
        `, [username]);

        // Query 3: Recent games
        const recentResult = await pool.query(`
            SELECT moves, level, timestamp 
            FROM leaderboard 
            WHERE username = $1 
            ORDER BY timestamp DESC 
            LIMIT 5
        `, [username]);

        const levelStats = {};
        levelResult.rows.forEach(row => {
            levelStats[row.level] = {
                count: parseInt(row.count),
                best: row.best
            };
        });

        console.log(`[DEBUG] Profile stats for user=${username}: total=${parseInt(overallResult.rows[0].totalGames)}, levels=${Object.keys(levelStats)}`);

        res.status(200).json({
            username: username,
            totalGames: parseInt(overallResult.rows[0].totalGames) || 0,
            bestScore: overallResult.rows[0].bestScore,
            levelStats: levelStats,
            recentGames: recentResult.rows
        });

    } catch (error) {
        res.status(500).json({ error: 'Server error', details: error.message });
    }
});

// Graceful shutdown
process.on('SIGINT', async () => {
    await pool.end();
    console.log('PostgreSQL pool closed.');
    process.exit(0);
});

app.listen(port, () => {
    console.log(`Backend server running on http://localhost:${port}`);
});

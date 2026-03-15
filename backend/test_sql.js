const { Pool } = require('pg');
const pool = new Pool({
    host: 'localhost',
    port: 5432,
    database: 'login_logout_app',
    user: 'postgres',
    password: 'postgres',
});

async function testFilter(level) {
    try {
        const result = await pool.query(
            'SELECT username, moves, level FROM leaderboard WHERE level = $1 ORDER BY moves ASC LIMIT 5',
            [level]
        );
        console.log(`Results for ${level}:`, JSON.stringify(result.rows, null, 2));
    } catch (err) {
        console.error(err);
    }
}

async function run() {
    await testFilter('Easy');
    await testFilter('Medium');
    await testFilter('Hard');
    await pool.end();
}

run();

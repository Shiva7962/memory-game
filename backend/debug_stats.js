const { Pool } = require('pg');
const pool = new Pool({
    host: 'localhost',
    port: 5432,
    database: 'login_logout_app',
    user: 'postgres',
    password: 'postgres',
});

async function debug() {
    try {
        console.log('--- Leaderboard Sample ---');
        const res = await pool.query('SELECT * FROM leaderboard LIMIT 5');
        console.table(res.rows);

        console.log('--- Stats for user demo ---');
        const username = 'demo';
        
        const countResult = await pool.query('SELECT COUNT(*) as "totalGames" FROM leaderboard WHERE username = $1', [username]);
        console.log('Total Games:', countResult.rows[0].totalGames);

        const levelResult = await pool.query(`
            SELECT 
                level,
                COUNT(*) as "count",
                MIN(moves) as "best"
            FROM leaderboard 
            WHERE username = $1 
            GROUP BY level
        `, [username]);
        console.log('Level breakdown count:', levelResult.rows.length);
        console.table(levelResult.rows);

        const levelStats = {};
        levelResult.rows.forEach(row => {
            levelStats[row.level] = {
                count: parseInt(row.count),
                best: row.best
            };
        });
        console.log('Generated levelStats object:', JSON.stringify(levelStats, null, 2));

    } catch (err) {
        console.error(err);
    } finally {
        await pool.end();
    }
}

debug();

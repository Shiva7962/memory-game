const http = require('http');

function testLevel(level) {
    const url = level ? `http://localhost:3000/leaderboard?level=${level}` : `http://localhost:3000/leaderboard`;
    console.log(`Testing URL: ${url}`);
    
    http.get(url, (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
            const scores = JSON.parse(data);
            console.log(`Results for ${level || 'default'}:`);
            scores.forEach(s => console.log(` - ${s.username}: ${s.moves} moves (${s.level})`));
            console.log('\n');
        });
    });
}

testLevel('Easy');
setTimeout(() => testLevel('Medium'), 1000);
setTimeout(() => testLevel('Hard'), 2000);

const http = require('http');
const { Client, GatewayIntentBits, EmbedBuilder, REST, Routes, SlashCommandBuilder } = require('discord.js');

const PORT = process.env.PORT || 3000;
http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.write('Discord Bot is online!');
    res.end();
}).listen(PORT, () => {
    console.log(`🌐 Web server gia lap dang chay tren port ${PORT}`);
});

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

const TOKEN = process.env.TOKEN;
const CLIENT_ID = '1536367859591155762';

const voiceSessions = new Map();
const studyData = new Map();

function createProgressBar(percent) {
    const totalBars = 12;
    const filledBars = Math.round((percent / 100) * totalBars);
    const emptyBars = totalBars - filledBars;
    return '█'.repeat(Math.max(0, filledBars)) + '░'.repeat(Math.max(0, emptyBars));
}

const commands = [
    new SlashCommandBuilder().setName('report').setDescription('Xem bao cao hoc tap ca nhan'),
    new SlashCommandBuilder().setName('leaderboard').setDescription('Xem bang xep hang hoc tap')
].map(cmd => cmd.toJSON());

const rest = new REST({ version: '10' }).setToken(TOKEN);

client.once('ready', async () => {
    console.log('🤖 Bot da san sang!');
    try {
        await rest.put(Routes.applicationCommands(CLIENT_ID), { body: commands });
        console.log('✅ Da dang ky thanh cong cac lenh Slash!');
    } catch (error) {
        console.error('Loi dang ky lenh:', error);
    }
});

client.on('voiceStateUpdate', (oldState, newState) => {
    const userId = newState.id;
    if (!oldState.channelId && newState.channelId) {
        voiceSessions.set(userId, Date.now());
    } else if (oldState.channelId && !newState.channelId) {
        const joinTime = voiceSessions.get(userId);
        if (joinTime) {
            const durationMs = Date.now() - joinTime;
            const durationMins = Math.floor(durationMs / (1000 * 60));
            voiceSessions.delete(userId);

            const userStats = studyData.get(userId) || { 
                t2: 0, t3: 0, t4: 0, t5: 0, t6: 0, t7: 0, cn: 0,
                weeklyTotal: 0,
                activeDays: 0
            };
            
            // Cong don vao tong thoi gian
            userStats.weeklyTotal += durationMins;
            userStats.t2 += durationMins; // Mac dinh tinh vao ngay hien tai
            studyData.set(userId, userStats);
        }
    }
});

client.on('interactionCreate', async interaction => {
    if (!interaction.isChatInputCommand()) return;
    const { commandName, user, member } = interaction;
    const stats = studyData.get(user.id) || { 
        t2: 0, t3: 0, t4: 0, t5: 0, t6: 0, t7: 0, cn: 0, 
        weeklyTotal: 0, activeDays: 0 
    };

    if (commandName === 'report') {
        const hours = Math.floor(stats.weeklyTotal / 60);
        const mins = stats.weeklyTotal % 60;
        const targetMins = 480; // 8 gio
        const progressPercent = Math.min(100, Math.round((stats.weeklyTotal / targetMins) * 100));
        const isPassed = stats.weeklyTotal >= targetMins;

        const displayName = member ? (member.nickname || user.username) : user.username;

        const reportEmbed = new EmbedBuilder()
            .setColor(isPassed ? 0x2ecc71 : 0xe74c3c)
            .setAuthor({ name: displayName, iconURL: user.displayAvatarURL() })
            .setTitle('📊 🏆 Báo Cáo Tuần')
            .setDescription(
                `📅 **Tuần:** 02/02 - 08/02/2026\n\n` +
                `📋 **Chi tiết theo ngày**\n` +
                `T2 2026-02-02: **${stats.t2}m** ${stats.t2 > 0 ? '✓' : '✗'}\n` +
                `T3 2026-02-03: **${stats.t3}m** ${stats.t3 > 0 ? '✓' : '✗'}\n` +
                `T4 2026-02-04: **${stats.t4}m** ${stats.t4 > 0 ? '✓' : '✗'}\n` +
                `T5 2026-02-05: **${stats.t5}m** ${stats.t5 > 0 ? '✓' : '✗'}\n` +
                `T6 2026-02-06: **${stats.t6}m** ${stats.t6 > 0 ? '✓' : '✗'}\n` +
                `T7 2026-02-07: **${stats.t7}m** ${stats.t7 > 0 ? '✓' : '✗'}\n` +
                `CN 2026-02-08: **${stats.cn}m** ${stats.cn > 0 ? '✓' : '✗'}\n\n` +
                `📊 **Tổng kết**\n` +
                `⏱️ **Tổng thời gian:** ${hours}h ${mins}m\n` +
                `📅 **Ngày có hoạt động:** ${stats.activeDays}/7\n` +
                `🎯 **Kết quả:** ${isPassed ? 'ĐẠT' : 'CHƯA ĐẠT'}\n\n` +
                `📊 **Tiến độ tuần**\n` +
                `${createProgressBar(progressPercent)} ${progressPercent}%`
            )
            .setFooter({ text: `✅ Yêu cầu: ≥4 ngày & ≥8h | Hôm nay lúc ${new Date().toLocaleTimeString('vi-VN', {hour: '2-digit', minute:'2-digit'})}` });

        await interaction.reply({ embeds: [reportEmbed] });
    }

    if (commandName === 'leaderboard') {
        const sortedUsers = Array.from(studyData.entries())
            .sort((a, b) => b[1].weeklyTotal - a[1].weeklyTotal)
            .slice(0, 10);

        let rankText = sortedUsers.length > 0 
            ? sortedUsers.map(([id, data], index) => {
                return `${index + 1}. <@${id}> - ${Math.floor(data.weeklyTotal / 60)}h ${data.weeklyTotal % 60}m`;
              }).join('\n')
            : 'Chưa có ai học hôm nay!';

        const leaderboardEmbed = new EmbedBuilder()
            .setColor(0x3498db)
            .setTitle('🏆 Bảng Xếp Hạng Học Tập')
            .setDescription('**Top Học Chăm Nhất:**\n' + rankText);

        await interaction.reply({ embeds: [leaderboardEmbed] });
    }
});

client.login(TOKEN);

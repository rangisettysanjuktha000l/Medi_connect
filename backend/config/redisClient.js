const Redis = require('ioredis');
const { config } = require('./env');

let redisClient = null;

/**
 * Initialize Redis client with configuration
 */
const initRedisClient = () => {
    try {
        const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';

        const redisConfig = {
            retryStrategy(times) {
                const delay = Math.min(times * 50, 2000);
                console.log(`⏳ Redis reconnecting... attempt ${times}, delay ${delay}ms`);
                return delay;
            },
            maxRetriesPerRequest: 3,
            enableReadyCheck: true,
            lazyConnect: false
        };

        // Add password if provided
        if (process.env.REDIS_PASSWORD) {
            redisConfig.password = process.env.REDIS_PASSWORD;
        }

        // Add TLS if enabled
        if (process.env.REDIS_TLS === 'true') {
            redisConfig.tls = {
                rejectUnauthorized: false
            };
        }

        redisClient = new Redis(redisUrl, redisConfig);

        // Event handlers
        redisClient.on('connect', () => {
            console.log('🔌 Redis client connecting...');
        });

        redisClient.on('ready', () => {
            console.log('✅ Redis connected successfully');
        });

        redisClient.on('error', (err) => {
            console.error('❌ Redis error:', err.message);
        });

        redisClient.on('close', () => {
            console.log('🔌 Redis connection closed');
        });

        redisClient.on('reconnecting', () => {
            console.log('🔄 Redis reconnecting...');
        });

        return redisClient;
    } catch (error) {
        console.error('❌ Failed to initialize Redis client:', error);
        return null;
    }
};

/**
 * Get Redis client instance
 */
const getRedisClient = () => {
    if (!redisClient) {
        return initRedisClient();
    }
    return redisClient;
};

/**
 * Close Redis connection gracefully
 */
const closeRedisConnection = async () => {
    if (redisClient) {
        try {
            await redisClient.quit();
            console.log('✅ Redis connection closed gracefully');
        } catch (error) {
            console.error('❌ Error closing Redis connection:', error);
            redisClient.disconnect();
        }
    }
};

/**
 * Check if Redis is connected
 */
const isRedisConnected = () => {
    return redisClient && redisClient.status === 'ready';
};

module.exports = {
    initRedisClient,
    getRedisClient,
    closeRedisConnection,
    isRedisConnected
};

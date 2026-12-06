process.env.NODE_ENV ??= 'test';
process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/helpdesk_test';
process.env.JWT_SECRET ??= 'test_jwt_secret_at_least_32_characters_long';
process.env.JWT_EXPIRES_IN ??= '1h';
process.env.CORS_ORIGIN ??= 'http://localhost:5173';
process.env.RABBITMQ_URL ??= 'amqp://test:test@localhost:5672';
process.env.RABBITMQ_EXCHANGE ??= 'helpdesk_topic_exchange';
process.env.INTERNAL_API_KEY ??= 'test_internal_api_key_at_least_32_characters';

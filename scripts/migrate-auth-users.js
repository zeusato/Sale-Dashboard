const { createClient } = require('@supabase/supabase-js');
const path = require('path');
const dotenv = require('dotenv');

// Load .env.local
dotenv.config({ path: path.resolve(__dirname, '../.env.local') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
    console.error('Missing Supabase credentials (URL or SERVICE_ROLE_KEY) in .env.local');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

const USERS_TO_MIGRATE = [
    {
        id: '540448ed-9af3-40dd-9f58-0ed04fde1230',
        email: 'user1@example.com',
        password: 'password123',	// Bạn nên đổi lại sau khi login
        role: 'user'
    },
    {
        id: '815cbc8a-74d3-4a7b-94e9-445846223ea8',
        email: 'user2@example.com',
        password: 'password123',
        role: 'user'
    },
    {
        id: 'd94427bf-23b2-4724-967d-078f8db2f76c',
        email: 'admin@example.com',
        password: 'password123',
        role: 'admin'
    }
];

async function migrateAuthUsers() {
    console.log('--- Migrating Auth Users to New Project ---');

    for (const u of USERS_TO_MIGRATE) {
        console.log(`Processing ${u.email} (ID: ${u.id})...`);

        const { data, error } = await supabase.auth.admin.createUser({
            id: u.id,
            email: u.email,
            password: u.password,
            email_confirm: true,
            user_metadata: { role: u.role }
        });

        if (error) {
            if (error.message.includes('already exists') || error.status === 422) {
                console.log(`  User with ID ${u.id} or email ${u.email} already exists. Skipping.`);
            } else {
                console.error(`  Error creating user ${u.email}:`, error.message);
            }
        } else {
            console.log(`  Successfully created Auth user ${u.email} with ID ${u.id}`);
        }
    }

    console.log('--- Migration Finished ---');
}

migrateAuthUsers();


const { createClient } = require('@supabase/supabase-js');
const path = require('path');
const dotenv = require('dotenv');

// Load .env.local
dotenv.config({ path: path.resolve(__dirname, '../.env.local') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
    console.error('Missing Supabase credentials (URL or SERVICE_ROLE_KEY) in .env.local');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

const USERS = [
    {
        email: 'admin@sales.com',
        password: 'admin123',
        fullName: 'Admin User',
        role: 'admin',
        brokerId: null // Admin might not have a broker_id, or needs a dummy one? Schema says broker_id in profiles is UNIQUE and references employees.
        // Wait, schema: broker_id TEXT REFERENCES employees(broker_id) UNIQUE
        // If admin needs a broker_id, we need to insert an employee record for them or leave it null (if schema allows).
        // Schema: broker_id TEXT REFERENCES employees(broker_id) UNIQUE. It is NULLABLE in profiles? Yes (no NOT NULL constraint on definition).
    },
    {
        email: 'manager@sales.com',
        password: 'manager123',
        fullName: 'Nguyen Nam Anh',
        role: 'user', // Managers are 'user' role in profiles, but have subordinates in employees table
        brokerId: 'MG271'
    },
    {
        email: 'employee@sales.com',
        password: 'employee123',
        fullName: 'Nguyen Thi Hong Hanh',
        role: 'user',
        brokerId: 'RE671'
    }
];

async function createUsers() {
    console.log('Starting user creation...');

    for (const u of USERS) {
        console.log(`Processing ${u.email}...`);

        // 1. Create Auth User
        // We use admin.createUser because only service_role can create users with specific passwords/confirmations without email
        const { data: user, error: createError } = await supabase.auth.admin.createUser({
            email: u.email,
            password: u.password,
            email_confirm: true,
            user_metadata: { full_name: u.fullName }
        });

        let userId = user?.user?.id;

        if (createError) {
            // If user already exists, try to get their ID
            if (createError.message.includes('already registered') || createError.status === 422) {
                console.log(`  User ${u.email} already exists. Fetching ID...`);
                // There isn't a direct "getUserByEmail" in older sdks, but listUsers works or just sign in.
                // Or easier: just update the profile assuming we can't easily get the ID without signing in.
                // Actually listUsers is available in admin
                const { data: listData } = await supabase.auth.admin.listUsers();
                const existing = listData.users.find(x => x.email === u.email);
                if (existing) {
                    userId = existing.id;
                    // Properly update password if needed? Skipping for now to avoid overwriting user custom passwords if any.
                    console.log(`  Found existing ID: ${userId}`);
                } else {
                    console.error(`  Could not find existing user ${u.email} despite error.`);
                    continue;
                }
            } else {
                console.error(`  Error creating user ${u.email}:`, createError.message);
                continue;
            }
        } else {
            console.log(`  Created auth user: ${userId}`);
        }

        // 2. Upsert Profile
        if (userId) {
            const profileData = {
                id: userId,
                role: u.role,
                broker_id: u.brokerId
            };

            // Remove broker_id if null to avoid constraint issues if unique index handles nulls weirdly (though standard SQL allows multiple nulls)
            // But here we want to explicitly set it.

            const { error: profileError } = await supabase
                .from('profiles')
                .upsert(profileData, { onConflict: 'id' });

            if (profileError) {
                console.error(`  Error upserting profile for ${u.email}:`, profileError.message);
            } else {
                console.log(`  Profile updated for ${u.email} (Role: ${u.role}, Broker: ${u.brokerId})`);
            }
        }
    }

    console.log('Done.');
}

createUsers();

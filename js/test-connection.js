import { supabase } from './supabase.js';

const status = document.getElementById('connection-status');

async function testConnection() {
    try {
        const { data, error } = await supabase
            .from('subjects')
            .select('id')
            .limit(1);

        if (error) {
            throw error;
        }

        status.textContent = 'Supabase Connected Successfully!';
        status.style.color = 'green';

        console.log('Koneksi berhasil!');
        console.log('Data:', data);

    } catch (error) {
        status.textContent = 'Connection Failed: ' + error.message;
        status.style.color = 'red';

        console.error('Koneksi gagal:', error);
    }
}

testConnection();

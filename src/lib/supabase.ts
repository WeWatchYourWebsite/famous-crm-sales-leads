import { createClient } from '@supabase/supabase-js';


// Initialize database client
const supabaseUrl = 'https://xumlvxzuiaqfhscsjbct.databasepad.com';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCIsImtpZCI6IjY5NjMzMzczLTU1MjYtNDEzZS04YmJlLWQ2NjVlMjc3N2UxMyJ9.eyJwcm9qZWN0SWQiOiJ4dW1sdnh6dWlhcWZoc2NzamJjdCIsInJvbGUiOiJhbm9uIiwiaWF0IjoxNzc5NTMzOTc4LCJleHAiOjIwOTQ4OTM5NzgsImlzcyI6ImZhbW91cy5kYXRhYmFzZXBhZCIsImF1ZCI6ImZhbW91cy5jbGllbnRzIn0.x6wg-KJtpgNbVohVDIAcQBuh822_a_9UksKk0y0zD88';
const supabase = createClient(supabaseUrl, supabaseKey);


export { supabase };
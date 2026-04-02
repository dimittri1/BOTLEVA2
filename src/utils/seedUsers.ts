export const seedUsers = async () => {
  try {
    const response = await fetch('/supabase/functions/v1/seed-users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error('Failed to seed users');
    }

    const result = await response.json();
    console.log('Users seeded successfully:', result);
    return result;
  } catch (error) {
    console.error('Error seeding users:', error);
    throw error;
  }
};
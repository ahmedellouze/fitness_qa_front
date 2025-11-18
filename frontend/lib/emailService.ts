interface EmailOptions {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
}

interface EmailService {
  sendEmail(options: EmailOptions): Promise<boolean>;
  sendToAdmins(subject: string, html: string, text?: string): Promise<boolean>;
}

class EmailServiceImpl implements EmailService {
  async sendEmail(options: EmailOptions): Promise<boolean> {
    try {
      // Import supabase client
      const { supabase } = await import('./supabaseClient');

      console.log('📧 Sending email via Supabase Edge Function:', {
        to: options.to,
        subject: options.subject,
        html: options.html.substring(0, 100) + '...',
        text: options.text,
      });

      // Call Supabase Edge Function
      const { data, error } = await supabase.functions.invoke('send-email', {
        body: options
      });

      if (error) {
        console.error('Supabase Edge Function error:', error);
        return false;
      }

      console.log('📧 Email sent successfully:', data);
      return data?.success || false;
    } catch (error) {
      console.error('Error sending email:', error);
      return false;
    }
  }

  async sendToAdmins(subject: string, html: string, text?: string): Promise<boolean> {
    try {
      // Import supabase client
      const { supabase } = await import('./supabaseClient');

      // Get all admin users
      const { data: admins, error: adminError } = await supabase
        .from('profiles')
        .select('id, name')
        .eq('role', 'admin')
        .eq('verified', true);

      if (adminError || !admins || admins.length === 0) {
        console.warn('No admin users found');
        return false;
      }

      console.log(`📧 Found ${admins.length} admin user(s) in database`);

      // For development/local environment, we'll use a simplified approach
      // In production, you might want to store admin emails in a separate table
      // or use a different method to retrieve them

      // For now, let's try a different approach - use the current user's session
      // to make admin calls, or use a predefined admin email for testing
      const isProduction = process.env.NODE_ENV === 'production';
      const isLocal = typeof window !== 'undefined' && window.location.hostname === 'localhost';

      if (isLocal && !isProduction) {
        // In local development, use a test admin email
        console.log('📧 Local development detected - using test admin email');
        const testAdminEmail = 'admin@local.test'; // You can change this

        const emailOptions: EmailOptions = {
          to: testAdminEmail,
          subject: `[TEST] ${subject}`,
          html: `<div style="border: 2px solid #ff6b6b; padding: 10px; margin: 10px 0;">
                  <strong>🧪 TEST EMAIL - LOCAL DEVELOPMENT</strong><br>
                  This is a test email sent from local development environment.
                 </div>${html}`,
          text,
        };

        return await this.sendEmail(emailOptions);
      }

      // For production or when admin API works
      try {
        // Get admin emails from auth.users (this might fail in local)
        const adminIds = admins.map(admin => admin.id);
        const { data: adminUsers, error: userError } = await supabase.auth.admin.listUsers();

        if (userError || !adminUsers) {
          console.error('Error fetching admin user details:', userError);
          console.log('💡 Tip: In local development, admin APIs might not work. Using fallback approach.');
          return false;
        }

        // Filter users to get only admins and extract their emails
        const adminEmails = adminUsers.users
          .filter(user => adminIds.includes(user.id))
          .map(user => user.email)
          .filter(email => email) as string[];

        if (adminEmails.length === 0) {
          console.warn('No admin emails found');
          return false;
        }

        console.log(`📧 Sending admin notification to ${adminEmails.length} admin(s):`, adminEmails);

        // Send email to all admins at once
        const emailOptions: EmailOptions = {
          to: adminEmails,
          subject,
          html,
          text,
        };

        return await this.sendEmail(emailOptions);

      } catch (adminApiError) {
        console.error('Admin API error:', adminApiError);
        console.log('💡 This is normal in local development. Admin APIs require special setup.');
        return false;
      }

    } catch (error) {
      console.error('Error sending email to admins:', error);
      return false;
    }
  }
}

// Export singleton instance
export const emailService = new EmailServiceImpl();

// Export types
export type { EmailOptions, EmailService };

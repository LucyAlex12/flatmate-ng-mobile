export function emailProblem(email: string): string | null {
  const value = email.trim();
  if (!value) return 'Enter your email.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'That email does not look right.';
  return null;
}

export function passwordProblem(password: string): string | null {
  if (!password) return 'Enter a password.';
  if (password.length < 8) return 'Use at least 8 characters.';
  if (!/[A-Z]/.test(password)) return 'Add at least one uppercase letter.';
  if (!/[a-z]/.test(password)) return 'Add at least one lowercase letter.';
  if (!/[0-9]/.test(password)) return 'Add at least one number.';
  if (!/[^A-Za-z0-9]/.test(password)) return 'Add at least one special character.';
  return null;
}

export function nameProblem(name: string): string | null {
  if (name.trim().length < 2) return 'Enter your full name.';
  return null;
}

export function phoneProblem(phone: string): string | null {
  const digits = phone.replace(/[^0-9]/g, '');
  if (!digits) return 'Enter your phone number.';
  if (digits.length < 10 || digits.length > 15) return 'Enter a valid phone number.';
  return null;
}

export function toNumber(text: string): number {
  const digits = text.replace(/[^0-9]/g, '');
  return digits === '' ? NaN : Number(digits);
}

export function naira(amount: number): string {
  return '₦' + amount.toLocaleString('en-NG');
}

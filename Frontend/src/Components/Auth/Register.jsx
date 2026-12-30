import { useContext, useState } from "react";
import api from "../../api";
import { useNavigate, Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import { Eye, EyeOff } from "lucide-react";
import { GoogleLogin } from "@react-oauth/google";
import { AuthContext } from "../../PrivateRouter/AuthContext";
import AuthLayout from "./AuthLayout";

function Register() {
  const navigate = useNavigate();
  const { login } = useContext(AuthContext);

  const [form, setForm] = useState({
    username: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirmPassword) {
      return toast.error("Passwords do not match");
    }
    try {
      await api.post("/auth/register", {
        username: form.username,
        email: form.email,
        phone: form.phone,
        status: "Active",
        password: form.password,
      });
      toast.success("Registration successful! Please login.");
      navigate("/login");
    } catch (error) {
      toast.error(error.response?.data?.message || "Registration failed");
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    try {
      const response = await api.post("/auth/google-login", {
        credential: credentialResponse?.credential
      });
      login(response.data.user, response.data.token);
      toast.success("Google sign-up successful!");
      navigate(response.data.user.role === "admin" ? "/admin" : "/");
    } catch (error) {
      toast.error(error.response?.data?.message || "Google sign-up failed");
    }
  };

  return (
    <>
    <AuthLayout
      image="/images/registerbanner.png"
      imageAlt="Gold bangles and jewellery"
      title={<>Celebrate every moment<br />with timeless gold.</>}
      description="Create an account to explore our collections and make every occasion shine."
    >
      <div className="mx-auto w-full min-w-0 max-w-sm rounded-3xl border border-brand-blue/15 bg-white/90 p-4 shadow-[0_24px_70px_rgba(10,41,66,0.14)] backdrop-blur-2xl sm:max-w-md sm:p-5 lg:max-w-xl lg:p-7">

          <div className="mb-1.5 text-center sm:mb-2"><div className="relative mb-1 flex justify-center sm:mb-1.5">
              <img src="/images/MS_Jewel.png" alt="MS Jewellery" className="h-16 w-24 rounded-lg bg-white p-1.5 object-contain shadow-sm sm:h-20 sm:w-28 sm:p-2 lg:h-24 lg:w-36" />
            </div>
            
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-brand-blue-dark sm:text-[11px] sm:tracking-[0.2em]">Find a little more sparkle</p>
          </div>

          <div className="px-0">
            <div className="mb-2 text-center sm:mb-3"><h2 className="mb-1 font-serif text-lg text-brand-blue-dark sm:text-xl">Create Your Account</h2>
              <p className="text-xs text-[var(--text-muted)] sm:text-sm">Join us and discover jewellery for every occasion.</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-1.5 sm:space-y-2">

              <div className="group space-y-1">
                <label htmlFor="register-username" className="block text-xs font-semibold text-brand-blue-dark/80">Full Name</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <svg className="h-5 w-5 text-[var(--text-muted)] transition-colors group-focus-within:text-brand-blue-dark" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                  </div>
                  <input id="register-username" name="username" type="text" placeholder="Full Name" onChange={handleChange} className="w-full rounded-xl border border-surface-border bg-white py-2 pl-11 pr-4 text-sm font-medium text-brand-blue-dark outline-none transition-all placeholder:text-[var(--text-muted)] focus:border-brand-blue-dark focus:ring-1 focus:ring-brand-orange/20 sm:py-2.5 lg:py-3" required />
                </div>
              </div>

              <div className="group space-y-1">
                <label htmlFor="register-email" className="block text-xs font-semibold text-brand-blue-dark/80">Email Address</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <svg className="h-5 w-5 text-[var(--text-muted)] transition-colors group-focus-within:text-brand-blue-dark" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <input id="register-email" name="email" type="email" placeholder="Email Address" onChange={handleChange} className="w-full rounded-xl border border-surface-border bg-white py-2 pl-11 pr-4 text-sm font-medium text-brand-blue-dark outline-none transition-all placeholder:text-[var(--text-muted)] focus:border-brand-blue-dark focus:ring-1 focus:ring-brand-orange/20 sm:py-2.5 lg:py-3" required />
                </div>
              </div>

              <div className="group space-y-1">
                <label htmlFor="register-phone" className="block text-xs font-semibold text-brand-blue-dark/80">Mobile Number</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <svg className="h-5 w-5 text-[var(--text-muted)] transition-colors group-focus-within:text-brand-blue-dark" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                    </svg>
                  </div>
                  <input id="register-phone" name="phone" type="text" placeholder="Mobile Number" onChange={handleChange} className="w-full rounded-xl border border-surface-border bg-white py-2 pl-11 pr-4 text-sm font-medium text-brand-blue-dark outline-none transition-all placeholder:text-[var(--text-muted)] focus:border-brand-blue-dark focus:ring-1 focus:ring-brand-orange/20 sm:py-2.5 lg:py-3" required />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="group space-y-1">
                <label htmlFor="register-password" className="block text-xs font-semibold text-brand-blue-dark/80">Password</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <svg className="h-5 w-5 text-[var(--text-muted)] transition-colors group-focus-within:text-brand-blue-dark" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  </div>
                  <input id="register-password" type={showPassword ? "text" : "password"} name="password" placeholder="Password" onChange={handleChange} className="w-full rounded-xl border border-surface-border bg-white py-2 pl-11 pr-12 text-sm font-medium text-brand-blue-dark outline-none transition-all placeholder:text-[var(--text-muted)] focus:border-brand-blue-dark focus:ring-1 focus:ring-brand-orange/20 sm:py-2.5 lg:py-3" required />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] transition-colors hover:text-brand-orange">
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              <div className="group space-y-1">
                <label htmlFor="register-confirm-password" className="block text-xs font-semibold text-brand-blue-dark/80">Confirm Password</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <svg className="h-5 w-5 text-[var(--text-muted)] transition-colors group-focus-within:text-brand-blue-dark" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  </div>
                  <input id="register-confirm-password" type={showConfirmPassword ? "text" : "password"} name="confirmPassword" placeholder="Confirm Password" onChange={handleChange} className="w-full rounded-xl border border-surface-border bg-white py-2 pl-11 pr-12 text-sm font-medium text-brand-blue-dark outline-none transition-all placeholder:text-[var(--text-muted)] focus:border-brand-blue-dark focus:ring-1 focus:ring-brand-orange/20 sm:py-2.5 lg:py-3" required />
                  <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] transition-colors hover:text-brand-orange">
                    {showConfirmPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>
              </div>

             

              <button type="submit" className="group relative mt-2 w-full cursor-pointer overflow-hidden rounded-xl border border-brand-orange/70 bg-brand-blue-dark py-3 text-sm font-semibold tracking-wide text-brand-orange-light shadow-lg transition-all hover:-translate-y-0.5 hover:border-brand-orange-light hover:bg-brand-orange-light hover:text-brand-blue-dark">
                <span className="relative z-10 flex items-center justify-center gap-2">
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                  </svg>
                  Create Account
                </span>
                <div className="absolute inset-0 bg-white/10 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
              </button>

              <div className="flex items-center gap-3 py-0">
                <div className="h-px flex-1 bg-brand-blue/15" />
                <span className="text-[11px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">OR</span>
                <div className="h-px flex-1 bg-brand-blue/15" />
              </div>
              <div className="auth-google-button flex w-full min-w-0 justify-center overflow-hidden [&>div]:flex [&>div]:justify-center">
                <GoogleLogin
                  onSuccess={handleGoogleSuccess}
                  onError={() => toast.error("Google sign-up failed. Please try again.")}
                  type="standard"
                  theme="outline"
                  size="large"
                  shape="rectangular"
                  width="320"
                  logo_alignment="center"
                />
              </div>

              <p className="pt-1 text-center text-xs text-[var(--text-muted)]">
                Already have an account?{" "}
                <Link to="/login" className="font-bold text-brand-orange-dark hover:underline">Login</Link>
              </p>

            </form>
          </div>
        </div>
      </AuthLayout>

     
      <div className="hidden">
        <div className="max-w-[1400px] mx-auto px-6 py-4 flex items-center justify-evenly gap-4">

          {/* Premium Quality */}
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border border-brand-orange/50 bg-white/5">
              <svg className="h-5 w-5 text-brand-orange" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
              </svg>
            </div>
            <div>
              <p className="text-xs font-semibold text-white leading-tight tracking-wide">Premium Quality</p>
              <p className="mt-0.5 text-[10px] leading-tight text-white/70">Beautiful jewellery, thoughtfully selected</p>
            </div>
          </div>

          <div className="hidden h-8 w-px bg-white/10 sm:block" />

          {/* Free Shipping */}
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border border-brand-orange/50 bg-white/5">
              <svg className="h-5 w-5 text-brand-orange" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0" />
              </svg>
            </div>
            <div>
              <p className="text-xs font-semibold text-white leading-tight tracking-wide">Free Shipping</p>
              <p className="mt-0.5 text-[10px] leading-tight text-white/70">On orders above Rs. 999</p>
            </div>
          </div>

          <div className="hidden h-8 w-px bg-white/10 sm:block" />

          {/* Secure Payment */}
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border border-brand-orange/50 bg-white/5">
              <svg className="h-5 w-5 text-brand-orange" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
            </div>
            <div>
              <p className="text-xs font-semibold text-white leading-tight tracking-wide">Secure Payment</p>
              <p className="mt-0.5 text-[10px] leading-tight text-white/70">100% safe & trusted</p>
            </div>
          </div>

          <div className="hidden h-8 w-px bg-white/10 sm:block" />

          {/* Easy Returns */}
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border border-brand-orange/50 bg-white/5">
              <svg className="h-5 w-5 text-brand-orange" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </div>
            <div>
              <p className="text-xs font-semibold text-white leading-tight tracking-wide">Easy Returns</p>
              <p className="mt-0.5 text-[10px] leading-tight text-white/70">Hassle-free returns</p>
            </div>
          </div>

        </div>
      </div>

    </>
  );
}

export default Register;

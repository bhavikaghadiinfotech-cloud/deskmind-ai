
import Link from 'next/link';
import {
  ArrowRight,
  Bot,
  Check,
  FileText,
  Globe,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Zap
} from 'lucide-react';

export default function Home() {
  return (
    <div className="landing">

      {/* Header */}
      <nav className="landing-nav">
        <Link href="/" className="brand">
          <span className="brand-icon">
            <Bot size={23} />
          </span>
          DeskMind<span className="brand-ai">AI</span>
        </Link>

        <div className="nav-links">
          <a href="#features">Features</a>
          <a href="#how">How it works</a>
          <a href="#pricing">Plans</a>
        </div>

        <div className="actions">
          <Link href="/login" className="text-link">
            Log in
          </Link>

          <Link href="/signup" className="button small">
            Get started <ArrowRight size={15} />
          </Link>
        </div>
      </nav>

      <main>

        {/* Hero Section */}
        <section className="hero">
          <div className="eyebrow">
            <span className="status-dot" />
            YOUR KNOWLEDGE. ALWAYS AVAILABLE.
          </div>

          <h1>
            A little intelligence.
            <br />
            <span>A lot more possibility.</span>
          </h1>

          <p>
            Turn your business knowledge into a helpful AI assistant.
            <br />
            Answer questions, capture leads, and give your team time back.
          </p>

          <div className="hero-actions">
            <Link href="/signup" className="button">
              Build your assistant <ArrowRight size={17} />
            </Link>

            <Link href="/demo" className="button secondary">
              Explore the live demo
            </Link>
          </div>

          <div className="hero-note">
            <Check size={14} />
            Free plan available <span>·</span> No credit card required
          </div>

          {/* Dashboard Preview */}
          <div className="hero-preview">
            <div className="preview-sidebar">
              <div className="brand">
                <Bot size={20} /> DeskMind AI
              </div>

              <span className="selected">
                <Globe size={16} /> Overview
              </span>

              <span>
                <FileText size={16} /> Knowledge base
              </span>

              <span>
                <MessageSquare size={16} /> Conversations
              </span>

              <span>
                <Sparkles size={16} /> Your assistant
              </span>

              <div className="preview-workspace">
                BD
                <strong>
                  Bright Smile Dental
                  <small>Demo workspace</small>
                </strong>
              </div>
            </div>

            <div className="preview-main">
              <div className="section-heading">
                <div>
                  <div className="eyebrow">
                    YOUR WORKSPACE, AT A GLANCE
                  </div>

                  <h2>Good things are happening.</h2>

                  <p>
                    Your assistant is ready to help your next customer.
                  </p>
                </div>

                <span className="badge green">
                  <span className="status-dot" />
                  Agent online
                </span>
              </div>

              <div className="stats mini">
                <article>
                  <MessageSquare />
                  <span>Messages this month</span>
                  <strong>68</strong>
                  <small>From your demo workspace</small>
                </article>

                <article>
                  <FileText />
                  <span>Knowledge sources</span>
                  <strong>6</strong>
                  <small>Ready to answer questions</small>
                </article>

                <article>
                  <Zap />
                  <span>Leads captured</span>
                  <strong>2</strong>
                  <small>A conversation worth starting</small>
                </article>
              </div>

              <div className="preview-chat">
                <div className="chat-bubble user">
                  How much is teeth whitening?
                </div>

                <div className="chat-bubble assistant">
                  Teeth whitening starts at $250 at Bright Smile Dental.
                  Would you like help requesting a consultation?

                  <small>
                    <FileText size={12} /> Price list.txt
                  </small>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="landing-section">
          <div className="eyebrow">
            BUILT FOR THE QUESTIONS THAT KEEP COMING
          </div>

          <h2>One assistant. A more connected business.</h2>

          <div className="feature-grid">
            {[
              {
                icon: FileText,
                title: 'Answers from your knowledge',
                text: 'Upload PDFs, Word documents, text files or a website. Give your assistant the information your customers need.'
              },
              {
                icon: Globe,
                title: 'At home on any website',
                text: 'Add a single script to WordPress, Shopify or your own site. A polished chat experience, on every screen.'
              },
              {
                icon: Zap,
                title: 'Keep the conversation moving',
                text: 'Capture contact details, connect your workflows and turn helpful answers into meaningful follow-ups.'
              }
            ].map(({ icon: Icon, title, text }) => (
              <article key={title}>
                <div className="feature-icon">
                  <Icon />
                </div>

                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        {/* How It Works Section */}
        <section id="how" className="landing-section tinted">
          <div className="eyebrow">
            FROM DOCUMENTS TO CONVERSATIONS
          </div>

          <h2>Your business, ready to answer.</h2>

          <div className="feature-grid">
            {[
              [
                '01',
                'Add your knowledge',
                'Bring your services, policies, prices and FAQs together.'
              ],
              [
                '02',
                'Make it yours',
                'Choose your model, personality, colours and welcome message.'
              ],
              [
                '03',
                'Meet your customers',
                'Install the widget and follow every conversation from your dashboard.'
              ]
            ].map(([n, title, text]) => (
              <article key={n}>
                <span className="step-number">{n}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Pricing Section */}
        <section id="pricing" className="landing-section">
          <div className="eyebrow">
            ROOM TO GROW
          </div>

          <h2>Start small. Make more possible.</h2>

          <div className="feature-grid">
            {[
              ['Free', '100 messages', '5 documents'],
              ['Starter', '2,000 messages', '50 documents'],
              ['Pro', '10,000 messages', '200 documents']
            ].map(([name, messages, documents]) => (
              <article className="pricing-card" key={name}>
                <h3>{name}</h3>

                <p>
                  {name === 'Free'
                    ? 'A place to get started.'
                    : 'For growing customer conversations.'}
                </p>

                <ul>
                  <li>
                    <Check size={16} />
                    {messages} / month
                  </li>

                  <li>
                    <Check size={16} />
                    {documents} / month
                  </li>

                  <li>
                    <Check size={16} />
                    All three AI providers
                  </li>

                  <li>
                    <Check size={16} />
                    Embeddable chat widget
                  </li>
                </ul>

                <Link href="/signup" className="button secondary">
                  Get started <ArrowRight size={16} />
                </Link>
              </article>
            ))}
          </div>

          <p className="muted centered">
            Demo subscriptions use Stripe test mode.
            Paid pricing is configured at checkout.
          </p>
        </section>

        {/* CTA Section */}
        <section className="cta">
          <ShieldCheck size={30} />

          <h2>Helpful answers start with your knowledge.</h2>

          <p>
            See how a fictional dental clinic puts DeskMind to work.
          </p>

          <Link href="/demo" className="button">
            Try the dental demo <ArrowRight size={17} />
          </Link>
        </section>

      </main>

      {/* Footer */}
      <footer>
        <span className="brand">
          <Bot size={20} /> DeskMind AI
        </span>

        <span className="footer-copyright">
          &copy; 2026{' '}
          <a
            href="https://www.aghadiinfotech.com/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Aghadi Infotech
          </a>
          . All rights reserved.
        </span>

        <Link href="/demo/dental">
          Dental demo site ↗
        </Link>
      </footer>

    </div>
  );
}

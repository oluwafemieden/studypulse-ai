#!/bin/bash
# StudyPulse AI — Quick Setup Script
# Run this once after cloning: bash setup.sh

set -e

echo ""
echo "  ✦ StudyPulse AI — Setup"
echo "  ─────────────────────────"
echo ""

# Check Node.js
if ! command -v node &> /dev/null; then
    echo "  ✗ Node.js not found. Please install Node.js 18+ first."
    echo "    https://nodejs.org"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'.' -f1 | cut -d'v' -f2)
echo "  ✓ Node.js $(node -v) detected"

# Install dependencies
echo "  → Installing server dependencies..."
cd server && npm install --silent
cd ..

echo "  → Installing client dependencies..."
cd client && npm install --silent
cd ..

echo "  → Installing root dependencies..."
npm install --silent

# Setup environment
if [ ! -f server/.env ]; then
    cp server/.env.example server/.env
    echo ""
    echo "  ⚠ Created server/.env from template"
    echo "    Please edit server/.env and add your ANTHROPIC_API_KEY"
    echo "    Get one at: https://console.anthropic.com"
    echo ""
else
    echo "  ✓ server/.env already exists"
fi

echo ""
echo "  ✦ Setup Complete!"
echo "  ─────────────────────────"
echo ""
echo "  Next steps:"
echo "  1. Edit server/.env and add your Anthropic API key"
echo "  2. Run: npm run dev"
echo "  3. Open: http://localhost:5173"
echo ""
echo "  Optional: Upload sample-moodle-export.csv to test with demo data"
echo ""

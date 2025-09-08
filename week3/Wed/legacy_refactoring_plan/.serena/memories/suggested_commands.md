# Suggested Commands

## Development Commands
Since this is a demonstration/example project, no specific build/test commands are configured.

## Testing
- Tests are written in Jest format but no package.json is present
- Run tests with: `jest` (if Jest is installed)
- Test files located in `tests/` directory

## File Operations (macOS/Darwin)
- List files: `ls -la`
- Find files: `find . -name "*.js"`
- Search in files: `grep -r "pattern" .`
- View file content: `cat filename` or `head -20 filename`

## Git Operations
- Check status: `git status`
- View diff: `git diff`
- Add files: `git add .`
- Commit: `git commit -m "message"`

## Project-Specific
- Main legacy code: `legacy/legacy-app.js`
- Original UserController: `src/UserController.js` 
- Stage 1 refactored: `src/refactored/stage1/UserController.js`
- Migration plan: `docs/migration-plan.md`
- Refactoring plan: `docs/usercontroller-refactoring-plan.md`
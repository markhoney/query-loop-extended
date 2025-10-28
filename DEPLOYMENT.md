# Deployment Guide

This guide explains how to set up and use the automated deployment workflows for the Query Loop Extended plugin.

## WordPress.org Deployment Setup

### 1. WordPress.org Account Setup

1. Create a WordPress.org account if you don't have one
2. Go to your profile page and generate an application password:
   - Visit: https://wordpress.org/support/profile/
   - Scroll down to "Application Passwords"
   - Generate a new password for "GitHub Actions Deployment"

### 2. GitHub Repository Secrets

Add these secrets to your GitHub repository:

1. Go to your repository on GitHub
2. Navigate to **Settings** → **Secrets and variables** → **Actions**
3. Click **New repository secret**
4. Add the following secrets:

#### Required Secrets

| Secret Name | Description | Value |
|-------------|-------------|-------|
| `WP_ORG_USERNAME` | Your WordPress.org username | Your WordPress.org username |
| `WP_ORG_PASSWORD` | Your WordPress.org application password | The application password you generated |

### 3. WordPress.org Plugin Repository

Before deploying, you need to:

1. Request a plugin repository on WordPress.org:
   - Visit: https://wordpress.org/plugins/developers/add/
   - Fill out the form with your plugin details
   - Wait for approval (usually 1-2 business days)

2. Once approved, you'll get access to the SVN repository:
   - `https://plugins.svn.wordpress.org/query-loop-extended/`

## Deployment Workflows

### Automatic Deployment (Recommended)

The plugin will automatically deploy when you:

1. **Create a GitHub Release**:
   - Go to **Releases** in your GitHub repository
   - Click **Create a new release**
   - Tag version (e.g., `v1.0.0`)
   - Add release notes
   - Publish the release

This triggers the full deployment workflow that:
- Builds the plugin zip file
- Deploys to WordPress.org
- Updates the plugin files in the repository

### Manual Deployment

You can manually trigger deployments:

1. Go to **Actions** in your GitHub repository
2. Select **WordPress.org Deployment**
3. Click **Run workflow**
4. Choose deployment type:
   - **Full**: Deploy plugin files and assets
   - **Assets-only**: Update only readme, screenshots, and assets

## WordPress.org Assets

The plugin includes assets for the WordPress.org repository in `.wordpress-org/`:

### Required Files

- `readme.txt` - Plugin description and documentation
- `banner-772x250.png` - Plugin banner (772x250 pixels)
- `banner-1544x500.png` - High-DPI banner (1544x500 pixels)
- `icon-128x128.png` - Plugin icon (128x128 pixels)
- `icon-256x256.png` - High-DPI icon (256x256 pixels)
- `screenshot-1.png` - Plugin screenshot

### Asset Guidelines

- **Banners**: Should showcase your plugin's functionality
- **Icons**: Simple, recognizable design that works at small sizes
- **Screenshots**: Show the plugin in action in the WordPress admin
- **Readme**: Follow WordPress.org readme standards

## Testing Before Deployment

Before deploying to WordPress.org:

1. **Run local tests**:
   ```bash
   ./run-tests.sh all
   ```

2. **Check WordPress.org guidelines**:
   - Review the [Plugin Handbook](https://developer.wordpress.org/plugins/)
   - Ensure your plugin follows coding standards
   - Test with different WordPress versions

3. **Test the build locally**:
   ```bash
   # Create a test zip file
   zip -r query-loop-extended.zip . -x "*.git*" "tests/*" "vendor/*" ".github/*"
   ```

## Troubleshooting

### Common Issues

1. **Authentication Failed**:
   - Verify your WordPress.org username and password
   - Ensure the application password is correct
   - Check that your account has access to the plugin repository

2. **Deployment Fails**:
   - Check the GitHub Actions logs for specific errors
   - Ensure all required files are present
   - Verify the plugin slug matches your WordPress.org repository

3. **Assets Not Updated**:
   - Use the "Assets-only" deployment option
   - Ensure files are in the `.wordpress-org/` directory
   - Check file permissions and formats

### Getting Help

- Check the [WordPress.org Plugin Handbook](https://developer.wordpress.org/plugins/)
- Review the [10up Actions Documentation](https://github.com/10up/actions-wordpress)
- Create an issue in this repository for plugin-specific problems

## Security Considerations

- Never commit your WordPress.org credentials to the repository
- Use application passwords instead of your main account password
- Regularly rotate your application passwords
- Review the GitHub Actions logs for any security issues

## Version Management

When releasing a new version:

1. Update the version number in `query-loop-extended.php`
2. Update the "Stable tag" in `.wordpress-org/readme.txt`
3. Add changelog entries in `.wordpress-org/readme.txt`
4. Create a GitHub release with the same version tag
5. The deployment will happen automatically

Example version update:
```php
// In query-loop-extended.php
Version: 1.0.1

// In .wordpress-org/readme.txt
Stable tag: 1.0.1

= 1.0.1 =
* Bug fix: Fixed date range filtering issue
* Enhancement: Improved performance for large queries
```
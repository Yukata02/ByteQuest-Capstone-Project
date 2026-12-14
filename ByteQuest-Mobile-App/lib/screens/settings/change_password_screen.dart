import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/app_button.dart';
import '../../data/mission_content_data.dart';
import '../../core/config/supabase_config.dart';
import '../../services/auth_service.dart';

class ChangePasswordScreen extends StatefulWidget {
  const ChangePasswordScreen({super.key, this.forced = false});

  /// Forced first-sign-in change for administrator-provisioned accounts:
  /// no back navigation, and the server clears the temporary-password flag.
  final bool forced;

  @override
  State<ChangePasswordScreen> createState() => _ChangePasswordScreenState();
}

class _ChangePasswordScreenState extends State<ChangePasswordScreen> {
  final _formKey = GlobalKey<FormState>();
  final _newPasswordController = TextEditingController();
  final _confirmPasswordController = TextEditingController();

  bool _isNewPasswordVisible = false;
  bool _isConfirmPasswordVisible = false;
  bool _isLoading = false;

  Future<void> _changePassword() async {
    if (!_formKey.currentState!.validate()) return;

    setState(() {
      _isLoading = true;
    });

    try {
      if (widget.forced) {
        await AuthService().completeForcedPasswordChange(
          _newPasswordController.text,
        );
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text(MissionContentData.forcedPasswordSaved),
            backgroundColor: AppTheme.accentGreen,
          ),
        );
        Navigator.of(
          context,
        ).pushNamedAndRemoveUntil('/dashboard', (_) => false);
        return;
      }
      await SupabaseConfig.client.auth.updateUser(
        UserAttributes(password: _newPasswordController.text),
      );

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Password changed successfully'),
            backgroundColor: AppTheme.accentGreen,
          ),
        );
        Navigator.pop(context);
      }
    } catch (e) {
      if (widget.forced &&
          e is StateError &&
          e.message == 'TEMP_PASSWORD_EXPIRED') {
        await AuthService().signOut();
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text(MissionContentData.tempPasswordExpired),
            backgroundColor: AppTheme.errorRed,
          ),
        );
        Navigator.of(context).pushNamedAndRemoveUntil('/login', (_) => false);
        return;
      }
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              widget.forced
                  ? (e is StateError && !e.message.contains('_')
                        ? e.message
                        : MissionContentData.forcedPasswordFailed)
                  : 'Failed to change password: ${e.toString()}',
            ),
            backgroundColor: AppTheme.errorRed,
          ),
        );
      }
    } finally {
      if (mounted) {
        setState(() {
          _isLoading = false;
        });
      }
    }
  }

  @override
  void dispose() {
    _newPasswordController.dispose();
    _confirmPasswordController.dispose();
    super.dispose();
  }

  Future<void> _signOutInstead() async {
    await AuthService().signOut();
    if (!mounted) return;
    Navigator.of(context).pushNamedAndRemoveUntil('/login', (_) => false);
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: !widget.forced,
      child: Scaffold(
        backgroundColor: AppTheme.backgroundOffWhite,
        appBar: AppBar(
          backgroundColor: Colors.transparent,
          elevation: 0,
          automaticallyImplyLeading: false,
          leading: widget.forced
              ? null
              : IconButton(
                  tooltip: MissionContentData.backLabel,
                  icon: const Icon(Icons.arrow_back, color: AppTheme.textDark),
                  onPressed: () => Navigator.pop(context),
                ),
          title: Text(
            widget.forced
                ? MissionContentData.forcedPasswordTitle
                : 'Change Password',
            style: AppTheme.headlineMedium.copyWith(
              fontWeight: FontWeight.bold,
            ),
          ),
        ),
        body: SafeArea(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24.0),
            child: Form(
              key: _formKey,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  // Icon
                  Center(
                    child: Container(
                      width: 100,
                      height: 100,
                      decoration: BoxDecoration(
                        color: AppTheme.primaryBlue.withOpacity(0.1),
                        shape: BoxShape.circle,
                      ),
                      child: Icon(
                        Icons.lock_outline,
                        size: 50,
                        color: AppTheme.primaryBlue,
                      ),
                    ),
                  ),
                  const SizedBox(height: 32),

                  Text(
                    'Create a new password',
                    style: AppTheme.headlineSmall.copyWith(
                      fontWeight: FontWeight.bold,
                    ),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 8),
                  Text(
                    widget.forced
                        ? MissionContentData.forcedPasswordIntro
                        : MissionContentData.forcedPasswordRules,
                    style: AppTheme.bodyMedium.copyWith(
                      color: AppTheme.textMedium,
                    ),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 32),

                  // New Password Field
                  Text(
                    'New Password',
                    style: AppTheme.labelLarge.copyWith(
                      color: AppTheme.textDark,
                    ),
                  ),
                  const SizedBox(height: 8),
                  TextFormField(
                    controller: _newPasswordController,
                    obscureText: !_isNewPasswordVisible,
                    decoration: InputDecoration(
                      labelText: MissionContentData.newPasswordFieldLabel,
                      hintText: 'Enter new password',
                      prefixIcon: Icon(
                        Icons.lock_outline,
                        color: AppTheme.primaryBlue,
                      ),
                      suffixIcon: IconButton(
                        tooltip: _isNewPasswordVisible
                            ? MissionContentData.hidePasswordLabel
                            : MissionContentData.showPasswordLabel,
                        icon: Icon(
                          _isNewPasswordVisible
                              ? Icons.visibility_outlined
                              : Icons.visibility_off_outlined,
                          color: AppTheme.textMedium,
                        ),
                        onPressed: () {
                          setState(() {
                            _isNewPasswordVisible = !_isNewPasswordVisible;
                          });
                        },
                      ),
                    ),
                    validator: (value) {
                      if (value == null || value.isEmpty) {
                        return 'Please enter a new password';
                      }
                      if (!MissionContentData.passwordMeetsPolicy(value)) {
                        return MissionContentData.forcedPasswordRules;
                      }
                      return null;
                    },
                  ),
                  const SizedBox(height: 20),

                  // Confirm Password Field
                  Text(
                    'Confirm New Password',
                    style: AppTheme.labelLarge.copyWith(
                      color: AppTheme.textDark,
                    ),
                  ),
                  const SizedBox(height: 8),
                  TextFormField(
                    controller: _confirmPasswordController,
                    obscureText: !_isConfirmPasswordVisible,
                    decoration: InputDecoration(
                      labelText: MissionContentData.confirmPasswordFieldLabel,
                      hintText: 'Confirm new password',
                      prefixIcon: Icon(
                        Icons.lock_outline,
                        color: AppTheme.primaryBlue,
                      ),
                      suffixIcon: IconButton(
                        tooltip: _isConfirmPasswordVisible
                            ? MissionContentData.hidePasswordLabel
                            : MissionContentData.showPasswordLabel,
                        icon: Icon(
                          _isConfirmPasswordVisible
                              ? Icons.visibility_outlined
                              : Icons.visibility_off_outlined,
                          color: AppTheme.textMedium,
                        ),
                        onPressed: () {
                          setState(() {
                            _isConfirmPasswordVisible =
                                !_isConfirmPasswordVisible;
                          });
                        },
                      ),
                    ),
                    validator: (value) {
                      if (value == null || value.isEmpty) {
                        return 'Please confirm your password';
                      }
                      if (value != _newPasswordController.text) {
                        return 'Passwords do not match';
                      }
                      return null;
                    },
                  ),
                  const SizedBox(height: 32),

                  // Change Password Button
                  AppButton.primary(
                    label: widget.forced
                        ? MissionContentData.forcedPasswordSave
                        : 'Change Password',
                    onPressed: _changePassword,
                    isLoading: _isLoading,
                    width: double.infinity,
                  ),
                  if (widget.forced) ...[
                    const SizedBox(height: 12),
                    TextButton(
                      onPressed: _isLoading ? null : _signOutInstead,
                      child: const Text(
                        MissionContentData.forcedPasswordSignOut,
                      ),
                    ),
                  ],
                  const SizedBox(height: 80),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
